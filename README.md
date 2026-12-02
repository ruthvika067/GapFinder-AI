# GapFinder AI

**An AI-powered personalized learning assistant that identifies knowledge gaps and helps students learn smarter.**

## Overview

GapFinder AI is an intelligent learning platform that helps students understand their study materials more effectively. Students can upload PDF notes, ask questions based on their learning materials, identify topics they need to improve, and generate quizzes to test their understanding.

The platform uses AI to provide personalized learning support instead of making students search through lengthy study materials manually.

## Problem Statement

Students often struggle to identify which topics they have understood and which topics require more attention. Reading lengthy study materials and preparing questions manually can also be time-consuming.

## Our Solution

GapFinder AI simplifies the learning process by allowing students to upload their study materials and interact with them using AI. It provides relevant answers, helps identify knowledge gaps, and generates quizzes for self-assessment.

## Key Features

- **PDF Upload:** Upload study materials in PDF format.
- **AI Tutor:** Ask questions and receive AI-generated answers based on uploaded study materials.
- **Knowledge Gap Identification:** Identify topics that need additional learning and improvement.
- **Quiz Generation:** Generate quizzes to test understanding of study materials.
- **User Authentication:** Secure user sign-up and login.
- **Study History:** View previously uploaded study materials.

## Technology Stack

| Technology | Purpose |
|---|---|
| Next.js | Frontend and application framework |
| TypeScript | Type-safe development |
| Tailwind CSS | User interface styling |
| Supabase Authentication | User authentication |
| Supabase PostgreSQL | Database management |
| pgvector | Vector storage and similarity search |
| Google Gemini API | AI-powered answers and quiz generation |
| unpdf | PDF text extraction |
| Vercel | Application deployment |

## How It Works

1. The student creates an account and logs in.
2. The student uploads a PDF containing study material.
3. The application extracts and processes the PDF text.
4. The processed content is divided into smaller chunks and stored in the database.
5. The student asks questions or requests a quiz.
6. AI retrieves relevant study content and generates responses.
7. Students can review their study materials and identify topics requiring improvement.

## Project Structure

```text
gapfinder-ai/
│
├── src/
│   └── app/
│
├── supabase/
│
├── public/
│
├── .env.local
├── .gitignore
├── package.json
├── package-lock.json
├── tsconfig.json
└── README.md
```

## Installation and Setup

### 1. Clone the Repository

```bash
git clone https://github.com/ruthvika067/GapFinder-AI.git
cd GapFinder-AI
```

### 2. Install Dependencies

```bash
npm install
```

### 3. Configure Environment Variables

Create a `.env.local` file in the root directory and add:

```env
NEXT_PUBLIC_SUPABASE_URL=your_supabase_url
NEXT_PUBLIC_SUPABASE_ANON_KEY=your_supabase_anon_key
GEMINI_API_KEY=your_gemini_api_key
```

Replace the placeholder values with your actual credentials.

### 4. Run the Application

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

## Future Enhancements

- Personalized learning roadmaps.
- Progress tracking and performance analytics.
- Support for additional document formats.
- Adaptive quizzes based on student performance.
- More detailed knowledge-gap reports.

## Deployment

The application can be deployed using **Vercel**. Configure the required environment variables in the Vercel project settings before deployment.

## Security

- Environment variables and API keys should not be committed to GitHub.
- User data is managed through Supabase.
- Authentication and database access should follow appropriate Supabase security policies.

## Team Project

Developed as part of a hackathon project to make learning more personalized, interactive, and effective.

---

**GapFinder AI – Learn Better. Identify Gaps. Improve Smarter.**
