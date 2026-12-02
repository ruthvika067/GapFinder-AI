
"use client";

import { useEffect, useState } from "react";
import { supabase } from "../lib/supabase";

type StudyNote = {
  id: string;
  filename: string;
  created_at: string;
};

export default function Home() {
  const [session, setSession] = useState<any>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [isSignup, setIsSignup] = useState(false);
  const [file, setFile] = useState<File | null>(null);
  const [question, setQuestion] = useState("");
  const [result, setResult] = useState("");
  const [loading, setLoading] = useState(false);
  const [message, setMessage] = useState("");
  const [history, setHistory] = useState<StudyNote[]>([]);

  useEffect(() => {
    supabase.auth.getSession().then(({ data }) => {
      setSession(data.session);
    });

    const { data } = supabase.auth.onAuthStateChange(
      (_event, newSession) => {
        setSession(newSession);
      }
    );

    return () => data.subscription.unsubscribe();
  }, []);

  useEffect(() => {
    if (session?.user?.id) {
      loadHistory();
    } else {
      setHistory([]);
    }
  }, [session?.user?.id]);

  async function loadHistory() {
    const { data, error } = await supabase
      .from("study_notes")
      .select("id, filename, created_at")
      .order("created_at", { ascending: false });

    if (error) {
      console.error("History error:", error.message);
      return;
    }

    setHistory(data || []);
  }

  async function authenticate() {
    setMessage("");

    if (!email || !password) {
      setMessage("Please enter your email and password.");
      return;
    }

    setLoading(true);

    try {
      const { data, error } = isSignup
        ? await supabase.auth.signUp({ email, password })
        : await supabase.auth.signInWithPassword({ email, password });

      if (error) throw error;

      if (isSignup && !data.session) {
        setMessage("Please check your email to confirm your account.");
      } else {
        setSession(data.session);
      }
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function logout() {
    await supabase.auth.signOut();
    setSession(null);
    setResult("");
    setQuestion("");
    setHistory([]);
  }

  async function callAI(action: string) {
    if (!session?.access_token) return;

    setLoading(true);
    setResult("");
    setMessage("");

    try {
      const response = await fetch("/api/route", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${session.access_token}`,
        },
        body: JSON.stringify({ action, question }),
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Request failed");
      }

      setResult(data.result || "No result returned.");
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  async function uploadPDF() {
    if (!file || !session?.access_token) {
      setMessage("Please select a PDF first.");
      return;
    }

    if (file.type !== "application/pdf") {
      setMessage("Please upload a PDF file.");
      return;
    }

    setLoading(true);
    setMessage("");
    setResult("");

    try {
      const formData = new FormData();
      formData.append("file", file);

      const response = await fetch("/api/route", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${session.access_token}`,
        },
        body: formData,
      });

      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.error || "Upload failed");
      }

      setMessage(data.message || "PDF uploaded successfully!");
      setFile(null);

      await loadHistory();
    } catch (error: any) {
      setMessage(error.message);
    } finally {
      setLoading(false);
    }
  }

  const pageStyle: React.CSSProperties = {
    minHeight: "100vh",
    background: "#f2f7f1",
    color: "#183b2b",
    fontFamily: "Arial, sans-serif",
  };

  const cardStyle: React.CSSProperties = {
    background: "#ffffff",
    border: "1px solid #dce9dc",
    borderRadius: "20px",
    padding: "28px",
    marginBottom: "22px",
    boxShadow: "0 8px 25px rgba(31, 75, 48, 0.06)",
  };

  const buttonStyle: React.CSSProperties = {
    background: "#26734d",
    color: "white",
    border: "none",
    borderRadius: "10px",
    padding: "13px 22px",
    cursor: "pointer",
    fontWeight: "bold",
  };

  const inputStyle: React.CSSProperties = {
    width: "100%",
    padding: "14px",
    border: "1px solid #cbdccb",
    borderRadius: "10px",
    marginTop: "9px",
    marginBottom: "18px",
    fontSize: "15px",
    boxSizing: "border-box",
    background: "#fbfdfb",
  };

  if (!session) {
    return (
      <main style={{
        ...pageStyle,
        display: "flex",
        alignItems: "center",
        justifyContent: "center",
        padding: "25px",
        background: "linear-gradient(135deg, #e4f1e5, #f8f5e9)",
      }}>
        <div style={{
          ...cardStyle,
          width: "100%",
          maxWidth: "430px",
          padding: "38px",
        }}>
          <div style={{ textAlign: "center", marginBottom: "30px" }}>
            <div style={{ fontSize: "45px" }}>🌿</div>
            <h1 style={{
              fontSize: "30px",
              color: "#26734d",
              margin: "10px 0",
            }}>
              GapFinder AI
            </h1>
            <p style={{ color: "#718477" }}>
              Your personal space to learn, grow and shine.
            </p>
          </div>

          <h2 style={{ fontSize: "23px", marginBottom: "8px" }}>
            {isSignup ? "Create your account" : "Welcome back!"}
          </h2>

          <p style={{ color: "#718477", marginBottom: "24px" }}>
            {isSignup
              ? "Start your learning journey with us."
              : "Ready to continue learning?"}
          </p>

          <label>Email address</label>
          <input
            style={inputStyle}
            type="email"
            placeholder="you@example.com"
            value={email}
            onChange={(e) => setEmail(e.target.value)}
          />

          <label>Password</label>
          <input
            style={inputStyle}
            type="password"
            placeholder="Enter your password"
            value={password}
            onChange={(e) => setPassword(e.target.value)}
          />

          <button
            style={{ ...buttonStyle, width: "100%", fontSize: "16px" }}
            onClick={authenticate}
            disabled={loading}
          >
            {loading
              ? "Please wait..."
              : isSignup
              ? "Create Account"
              : "Login"}
          </button>

          <p style={{ textAlign: "center", marginTop: "22px" }}>
            {isSignup ? "Already have an account?" : "New to GapFinder?"}
            <button
              onClick={() => {
                setIsSignup(!isSignup);
                setMessage("");
              }}
              style={{
                border: "none",
                background: "none",
                color: "#26734d",
                fontWeight: "bold",
                cursor: "pointer",
                marginLeft: "6px",
              }}
            >
              {isSignup ? "Login" : "Sign up"}
            </button>
          </p>

          {message && (
            <p style={{ color: "#b54747", textAlign: "center" }}>
              {message}
            </p>
          )}
        </div>
      </main>
    );
  }

  return (
    <main style={pageStyle}>
      <nav style={{
        background: "#ffffff",
        padding: "20px 7%",
        display: "flex",
        justifyContent: "space-between",
        alignItems: "center",
        borderBottom: "1px solid #dce9dc",
      }}>
        <h2 style={{ color: "#26734d", margin: 0 }}>
          🌿 GapFinder AI
        </h2>

        <button
          onClick={logout}
          style={{
            ...buttonStyle,
            background: "#e9f2e9",
            color: "#26734d",
          }}
        >
          Logout
        </button>
      </nav>

      <div style={{ maxWidth: "1000px", margin: "auto", padding: "35px 20px" }}>
        <div style={{ textAlign: "center", padding: "25px 0 35px" }}>
          <p style={{ color: "#57916b", fontWeight: "bold" }}>
            YOUR LEARNING COMPANION
          </p>
          <h1 style={{ fontSize: "38px", margin: "10px 0" }}>
            Learn better. <span style={{ color: "#26734d" }}>Grow smarter.</span>
          </h1>
          <p style={{ color: "#718477" }}>
            Upload your notes, ask questions and discover what to learn next.
          </p>
        </div>

        <section style={cardStyle}>
          <h2>📚 Upload Study Material</h2>
          <p style={{ color: "#718477" }}>
            Choose a PDF to add it to your personal study library.
          </p>

          <input
            style={inputStyle}
            type="file"
            accept="application/pdf"
            onChange={(e) => setFile(e.target.files?.[0] || null)}
          />

          <button
            style={buttonStyle}
            onClick={uploadPDF}
            disabled={loading}
          >
            {loading ? "Processing..." : "Upload PDF"}
          </button>
        </section>

        <section style={cardStyle}>
          <h2>🗂️ My Study History</h2>
          <p style={{ color: "#718477" }}>
            Your previously uploaded study files are saved to your account.
          </p>

          {history.length === 0 ? (
            <p style={{
              padding: "20px",
              background: "#f4f8f3",
              borderRadius: "12px",
              color: "#718477",
            }}>
              No study files yet. Upload your first PDF to see it here.
            </p>
          ) : (
            <div>
              {history.map((note) => (
                <div
                  key={note.id}
                  style={{
                    display: "flex",
                    justifyContent: "space-between",
                    alignItems: "center",
                    gap: "12px",
                    padding: "15px",
                    marginTop: "10px",
                    background: "#f4f8f3",
                    borderRadius: "12px",
                  }}
                >
                  <div>
                    <strong>📄 {note.filename}</strong>
                    <p style={{
                      color: "#718477",
                      fontSize: "13px",
                      margin: "5px 0 0",
                    }}>
                      Uploaded: {new Date(note.created_at).toLocaleDateString()}
                    </p>
                  </div>
                  <span style={{ color: "#26734d", fontSize: "13px" }}>
                    Saved
                  </span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section style={cardStyle}>
          <h2>💬 Ask Your AI Tutor</h2>
          <p style={{ color: "#718477" }}>
            Ask anything about your uploaded study material.
          </p>

          <textarea
            rows={4}
            placeholder="Type your question here..."
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            style={{
              ...inputStyle,
              resize: "vertical",
            }}
          />

          <div style={{
            display: "flex",
            gap: "12px",
            flexWrap: "wrap",
          }}>
            <button
              style={buttonStyle}
              onClick={() => callAI("ask")}
              disabled={loading || !question.trim()}
            >
              Ask Question
            </button>

            <button
              style={{
                ...buttonStyle,
                background: "#e9f2e9",
                color: "#26734d",
              }}
              onClick={() => callAI("gaps")}
              disabled={loading}
            >
              Find Knowledge Gaps
            </button>

            <button
              style={{
                ...buttonStyle,
                background: "#e9f2e9",
                color: "#26734d",
              }}
              onClick={() => callAI("quiz")}
              disabled={loading}
            >
              Generate Quiz
            </button>
          </div>
        </section>

        {message && (
          <div style={{
            ...cardStyle,
            background: "#edf6ed",
            color: "#26734d",
          }}>
            {message}
          </div>
        )}

        {loading && (
          <div style={cardStyle}>
            Processing your request. Please wait...
          </div>
        )}

        {result && (
          <section style={cardStyle}>
            <h2>✨ Your Learning Result</h2>
            <div style={{
              whiteSpace: "pre-wrap",
              lineHeight: "1.8",
            }}>
              {result}
            </div>
          </section>
        )}
      </div>
    </main>
  );
}
