import mongoose, { ClientSession } from "mongoose";
import dotenv from "dotenv";

dotenv.config();

let connectionPromise: Promise<typeof mongoose> | null = null;
let listenersRegistered = false;

export const getMongoUri = (): string | null => {
  const uri = process.env.MONGODB_URI?.trim() || process.env.MONGO_URL?.trim();
  return uri || null;
};

const registerConnectionListeners = () => {
  if (listenersRegistered) {
    return;
  }
  listenersRegistered = true;

  mongoose.connection.on("error", (err) => {
    console.error("MongoDB connection error:", err);
  });

  mongoose.connection.on("disconnected", () => {
    console.warn("MongoDB disconnected.");
  });
};

export const connectDB = async (): Promise<typeof mongoose> => {
  if (mongoose.connection.readyState === 1) {
    return mongoose;
  }

  if (connectionPromise) {
    return connectionPromise;
  }

  const mongoUri = getMongoUri();
  if (!mongoUri) {
    throw new Error(
      "MONGODB_URI (or MONGO_URL) is not configured in environment variables."
    );
  }

  registerConnectionListeners();

  connectionPromise = mongoose
    .connect(mongoUri, {
      dbName: process.env.MONGODB_DB_NAME?.trim() || "enterprise_hub",
      maxPoolSize: 10,
      minPoolSize: 2,
      serverSelectionTimeoutMS: 5000,
      socketTimeoutMS: 45000,
    })
    .then((conn) => {
      console.log(`MongoDB connected: ${conn.connection.host}/${conn.connection.name}`);
      return conn;
    })
    .catch((err) => {
      connectionPromise = null;
      throw err;
    });

  return connectionPromise;
};

export const disconnectDB = async (): Promise<void> => {
  if (mongoose.connection.readyState !== 0) {
    await mongoose.disconnect();
    connectionPromise = null;
  }
};

export const isValidObjectId = (value: unknown): value is string => {
  if (typeof value !== "string") {
    return false;
  }
  const trimmed = value.trim();
  return trimmed.length === 24 && mongoose.Types.ObjectId.isValid(trimmed);
};

export const toObjectId = (id: string): mongoose.Types.ObjectId =>
  new mongoose.Types.ObjectId(id);

export const isDuplicateKeyError = (error: unknown): boolean => {
  if (!error || typeof error !== "object") {
    return false;
  }
  const err = error as { code?: number; cause?: { code?: number } };
  return err.code === 11000 || err.cause?.code === 11000;
};

export const runInTransaction = async <T>(
  work: (session: ClientSession) => Promise<T>
): Promise<T> => {
  const session = await mongoose.startSession();
  try {
    let result!: T;
    await session.withTransaction(async () => {
      result = await work(session);
    });
    return result;
  } finally {
    await session.endSession();
  }
};

export default mongoose;
