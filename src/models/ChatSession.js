import mongoose from "mongoose"

const citationSchema = new mongoose.Schema(
  {
    id: String,
    type: String,
    title: String,
    authors: [String],
    year: Number,
    source: String,
    url: String,
    snippet: String,
    status: String,
    location: String
  },
  { _id: false }
)

const structuredAnswerSchema = new mongoose.Schema(
  {
    conditionOverview: String,
    researchInsights: [String],
    clinicalTrials: [String],
    followUpQuestions: [String],
    caution: String,
    modelUsed: String
  },
  { _id: false }
)

const messageSchema = new mongoose.Schema(
  {
    role: {
      type: String,
      enum: ["user", "assistant"],
      required: true
    },
    content: {
      type: String,
      required: true
    },
    structuredInput: {
      patientName: String,
      disease: String,
      intent: String,
      location: String
    },
    structuredAnswer: structuredAnswerSchema,
    evidence: [citationSchema],
    metadata: mongoose.Schema.Types.Mixed,
    createdAt: {
      type: Date,
      default: Date.now
    }
  },
  { _id: false }
)

const chatSessionSchema = new mongoose.Schema(
  {
    patientName: String,
    disease: String,
    location: String,
    messages: [messageSchema],
    latestEvidence: [citationSchema],
    latestAnswer: structuredAnswerSchema
  },
  {
    timestamps: true
  }
)

export const ChatSession = mongoose.model("ChatSession", chatSessionSchema)

