
import { NextRequest, NextResponse } from "next/server";
import { createClient } from "@supabase/supabase-js";
import { GoogleGenAI } from "@google/genai";
import { extractText } from "unpdf";

export const runtime = "nodejs";
export const maxDuration = 60;

// Gemini connection
const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY!,
});

// Supabase connection using logged-in user's token
function getDatabase(token: string) {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      global: {
        headers: {
          Authorization: `Bearer ${token}`,
        },
      },
    }
  );
}

// Divide text into smaller chunks
function splitText(text: string) {
  const words = text.split(/\s+/);
  const chunks: string[] = [];
  const chunkSize = 180;
  const overlap = 30;

  for (let i = 0; i < words.length; i += chunkSize - overlap) {
    const chunk = words.slice(i, i + chunkSize).join(" ");

    if (chunk.trim()) {
      chunks.push(chunk);
    }
  }

  return chunks;
}

// Generate Gemini embeddings
async function createEmbeddings(
  texts: string[],
  taskType: "RETRIEVAL_DOCUMENT" | "RETRIEVAL_QUERY"
) {
  const response = await ai.models.embedContent({
    model: "gemini-embedding-001",
    contents: texts,
    config: {
      taskType,
      outputDimensionality: 768,
    },
  });

  if (!response.embeddings || response.embeddings.length !== texts.length) {
    throw new Error("Failed to generate all text embeddings.");
  }

  return response.embeddings.map((item) => {
    if (!item.values || item.values.length !== 768) {
      throw new Error("Invalid embedding dimension returned by Gemini.");
    }

    return item.values;
  });
}

// Generate AI response
async function generateAnswer(prompt: string) {
  const response = await ai.models.generateContent({
    model: "gemini-3.5-flash-lite",
    contents: prompt,
  });

  const result = response.text;

  if (!result) {
    throw new Error("Gemini did not return a response.");
  }

  return result;
}

export async function POST(req: NextRequest) {
  try {
    // =====================================
    // 1. AUTHENTICATION
    // =====================================

    const authorization = req.headers.get("authorization");

    if (!authorization?.startsWith("Bearer ")) {
      return NextResponse.json(
        { error: "Please login first." },
        { status: 401 }
      );
    }

    const token = authorization.slice(7);
    const db = getDatabase(token);

    const { data: authData, error: authError } =
      await db.auth.getUser(token);

    if (authError || !authData.user) {
      return NextResponse.json(
        { error: "Invalid login session." },
        { status: 401 }
      );
    }

    const userId = authData.user.id;

    // =====================================
    // 2. PDF UPLOAD AND TEXT EXTRACTION
    // =====================================

    const contentType = req.headers.get("content-type") || "";

    if (contentType.includes("multipart/form-data")) {
      const formData = await req.formData();
      const file = formData.get("file");

      if (!(file instanceof File)) {
        return NextResponse.json(
          { error: "Please select a PDF file." },
          { status: 400 }
        );
      }

      if (file.type !== "application/pdf") {
        return NextResponse.json(
          { error: "Only PDF files are supported." },
          { status: 400 }
        );
      }

      if (file.size > 10 * 1024 * 1024) {
        return NextResponse.json(
          { error: "PDF must be smaller than 10 MB." },
          { status: 400 }
        );
      }

      // Extract PDF text
      const buffer = new Uint8Array(await file.arrayBuffer());

      const extracted = await extractText(buffer, {
        mergePages: true,
      });

      const text = Array.isArray(extracted.text)
        ? extracted.text.join("\n")
        : extracted.text;

      if (!text || !text.trim()) {
        return NextResponse.json(
          { error: "No readable text found in this PDF." },
          { status: 400 }
        );
      }

      // Divide text into chunks
      const chunks = splitText(text);

      if (chunks.length === 0) {
        return NextResponse.json(
          { error: "Unable to process PDF content." },
          { status: 400 }
        );
      }

      // Generate embeddings
      const embeddings = await createEmbeddings(
        chunks,
        "RETRIEVAL_DOCUMENT"
      );

      // Save PDF information
      const { data: note, error: noteError } = await db
        .from("study_notes")
        .insert({
          user_id: userId,
          filename: file.name,
        })
        .select("id")
        .single();

      if (noteError) {
        throw noteError;
      }

      // Prepare chunk records
      const records = chunks.map((content, index) => ({
        user_id: userId,
        note_id: note.id,
        content,
        embedding: embeddings[index],
      }));

      // Store chunks in Supabase
      const { error: insertError } = await db
        .from("study_chunks")
        .insert(records);

      if (insertError) {
        await db
          .from("study_notes")
          .delete()
          .eq("id", note.id);

        throw insertError;
      }

      return NextResponse.json({
        success: true,
        message: `Successfully uploaded ${file.name}.`,
        chunks: chunks.length,
      });
    }

    // =====================================
    // 3. AI REQUESTS
    // =====================================

    const body = await req.json();
    const { action, question } = body;

    const allowedActions = ["ask", "quiz", "gaps"];

    if (!allowedActions.includes(action)) {
      return NextResponse.json(
        { error: "Invalid action." },
        { status: 400 }
      );
    }

    if (action === "ask" && !question?.trim()) {
      return NextResponse.json(
        { error: "Please enter a question." },
        { status: 400 }
      );
    }

    // Check uploaded study material
    const { data: notes, error: notesError } = await db
      .from("study_notes")
      .select("id")
      .eq("user_id", userId)
      .limit(1);

    if (notesError) {
      throw notesError;
    }

    if (!notes || notes.length === 0) {
      return NextResponse.json(
        { error: "Please upload your study PDF first." },
        { status: 400 }
      );
    }

    // =====================================
    // 4. QUERY EMBEDDING
    // =====================================

    let searchText = question || "";

    if (action === "quiz") {
      searchText =
        "Important concepts, definitions, explanations and key topics";
    }

    if (action === "gaps") {
      searchText =
        "Important concepts, key topics and learning objectives";
    }

    const queryEmbeddings = await createEmbeddings(
      [searchText],
      "RETRIEVAL_QUERY"
    );

    const queryEmbedding = queryEmbeddings[0];

    // =====================================
    // 5. RAG VECTOR RETRIEVAL
    // =====================================

    const { data: matches, error: searchError } =
      await db.rpc("match_study_chunks", {
        query_embedding: queryEmbedding,
        match_count: 6,
      });

    if (searchError) {
      throw searchError;
    }

    if (!matches || matches.length === 0) {
      return NextResponse.json(
        { error: "No relevant study material found." },
        { status: 404 }
      );
    }

    // Retrieved context
    const context = matches
      .map((item: { content: string }) => item.content)
      .join("\n\n");

    // =====================================
    // 6. BUILD AI PROMPT
    // =====================================

    let prompt = "";

    if (action === "ask") {
      prompt = `
You are GapFinder AI, a friendly study tutor.

Answer the student's question using the retrieved study material.

Instructions:
- Explain in simple language.
- Use headings and bullet points when helpful.
- Do not invent unsupported facts.
- If the answer is not available in the material, say so.

STUDY MATERIAL:
${context}

STUDENT QUESTION:
${question}
`;
    }

    if (action === "quiz") {
      prompt = `
You are GapFinder AI.

Create exactly 5 multiple-choice questions from the study material.

For each question provide:
1. Question
2. Four options (A, B, C and D)
3. Correct answer
4. Short explanation

Test understanding rather than only memorization.

STUDY MATERIAL:
${context}
`;
    }

    if (action === "gaps") {
      prompt = `
You are GapFinder AI, a learning assessment assistant.

Identify 3 to 5 important concepts from the study material.

For each concept provide:
1. Concept name
2. What the student should understand
3. One diagnostic question
4. Suggested improvement activity

IMPORTANT:
These are potential knowledge gaps, not confirmed weaknesses.
A student's answers are needed to confirm their actual weaknesses.

STUDY MATERIAL:
${context}
`;
    }

    // =====================================
    // 7. GEMINI RESPONSE GENERATION
    // =====================================

    const result = await generateAnswer(prompt);

    return NextResponse.json({
      success: true,
      action,
      result,
      retrievedChunks: matches.length,
    });

  } catch (error) {
    console.error("GapFinder API error:", error);

    return NextResponse.json(
      {
        error:
          error instanceof Error
            ? error.message
            : "Something went wrong.",
      },
      { status: 500 }
    );
  }
}
