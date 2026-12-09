# Family Health Vault

A full-stack personal and family healthcare management platform built with **Spring Boot**, **PostgreSQL**, **React (TypeScript)**, and **Google Gemini AI**. Designed to keep medical records, prescriptions, daily vitals, and doctor-visit summaries organized per family member in one secure workspace.

---

## Core Modules & Features

### 1. Family Profiles & Authentication
* **Account & Family Onboarding:** User registration and HTTP Basic Authentication with a guided post-signup family setup.
* **Multi-Member Profiles:** Manage separate health profiles for yourself, your spouse, parents, and children—tracking blood group, height, weight, allergies, chronic conditions, and emergency contacts.

### 2. Medical Document Vault
* **File Uploads & Storage:** Upload multi-page PDF lab reports, prescriptions, vaccination records, and diagnostic scans (up to 20 MB per file) stored locally on disk with metadata indexed in PostgreSQL.
* **Filter & Inline Preview:** Filter records by document category, view chronological timelines, preview PDFs and images directly in the browser, or download originals.

### 3. Medication & Prescription Tracker
* **Active & Stopped Prescriptions:** Record medicine name, dosage, frequency, timing, meal instructions, prescribing doctor, and course dates.
* **One-Click Daily Dose Logging:** Mark active medications as taken for the day with timestamped intake badges (`Taken 1x today`).

### 4. Health Metrics & Vitals Tracker
* **5 Core Vitals:** Log **Blood Pressure** (systolic/diastolic), **Blood Sugar** (Fasting, Post-Meal, Random), **Body Weight**, **Heart Rate**, and **Oxygen Saturation (SpO2)** with measurement context.
* **Automatic Range Badges & SVG Charts:** Displays color-coded status indicators (*Normal*, *Elevated*, *High*, *Low*) and plots historical trends using a built-in responsive SVG line chart.

### 5. Gemini AI Health Assistant
* **Context-Aware Health Q&A:** Powered by **Spring AI** and **Google Gemini (`gemini-2.5-flash`)**, automatically reading the selected family member's profile, active medications, recent vitals, and uploaded document titles.
* **Doctor Visit Preparation Summary:** Generates a structured pre-appointment briefing highlighting current medications, vitals trends, and suggested questions for the physician.
* **Persistent Chat & Guardrails:** Stores conversation history per family member in PostgreSQL with built-in educational medical disclaimers.

---

## Tech Stack

| Layer | Technologies |
| :--- | :--- |
| **Backend** | Java 25, Spring Boot 4.1, Spring Security, Spring Data JPA, Flyway, Spring AI (Google GenAI) |
| **Database** | PostgreSQL 17 (UUID primary keys, JSONB columns) |
| **Frontend** | React, TypeScript, Vite, Tailwind CSS v4, Lucide Icons, Axios |
| **File Storage** | Local disk storage (`backend/local-storage/`) |

---

## Project Structure

```text
family-health-app/
├── backend/
│   ├── src/main/java/com/familyhealth/
│   │   ├── ai/            # Gemini AI assistant controller & patient health context builder
│   │   ├── documents/     # Medical document upload, preview, download, and CRUD
│   │   ├── family/        # Family onboarding & patient profile management
│   │   ├── identity/      # User registration, Basic Auth security, and session endpoints
│   │   ├── medications/   # Prescriptions & daily dose intake logging
│   │   └── metrics/       # Health metrics & vitals tracking endpoints
│   └── src/main/resources/
│       ├── application.yml
│       └── application-local.yml   # Local secrets (excluded from Git)
├── frontend/
│   └── src/
│       ├── api/           # Typed Axios client & Basic Auth interceptor
│       └── components/    # Dashboard, Family Profiles, Vault, Medications, Metrics, AI Chat
└── .gitignore
```

---

## Local Setup & Running Instructions

### Prerequisites
* **Java 25** and **Maven** (or IntelliJ IDEA)
* **PostgreSQL 17** running locally on port `5432`
* **Node.js 20+** and **npm**
* A **Google AI Studio API Key** from [aistudio.google.com/apikey](https://aistudio.google.com/apikey)

### 1. Database Setup
Create a PostgreSQL database named `family_health`:
```sql
CREATE DATABASE family_health;
```

### 2. Backend Configuration (`application-local.yml`)
Create `backend/src/main/resources/application-local.yml` (this file is ignored by Git to keep credentials private):
```yaml
spring:
  datasource:
    password: postgres

  servlet:
    multipart:
      max-file-size: 20MB
      max-request-size: 20MB

  ai:
    google:
      genai:
        api-key: AIzaSyYourGeminiApiKey
        chat:
          options:
            model: gemini-2.5-flash

app:
  jwt:
    secret: dev-local-super-secret-jwt-key-minimum-32-characters-long
```

Run `FamilyHealthApplication` with the `local` profile active (`--spring.profiles.active=local`). The backend API starts on **`http://localhost:8080`**.

### 3. Frontend Setup
```bash
cd frontend
npm install
npm run dev
```
Open **`http://localhost:5173`** in your browser (Vite proxies `/api` requests automatically to port `8080`).
