import "dotenv/config";
import mongoose from "mongoose";
import User from "../models/User.js";
import InterviewSession from "../models/InterviewSession.js";

async function checkIndexes() {
  try {
    await mongoose.connect(process.env.MONGODB_URI, {
      autoIndex: false,
      autoCreate: false,
    });

    const indexes =
      await InterviewSession.collection.indexes();

    console.log("\nDatabase indexes:");
    console.dir(indexes, { depth: null });

    const user = await User.findOne({
      email: "jordan@player.com",
    }).select("_id");

    if (!user) {
      throw new Error("Test user not found.");
    }

    const result = await InterviewSession.find({
      userId: user._id,
      status: "completed",
    })
      .sort({
        createdAt: -1,
        _id: -1,
      })
      .limit(10)
      .lean()
      .explain("executionStats");

    console.log("\nQuery execution statistics:");

    console.table({
      documentsReturned:
        result.executionStats.nReturned,

      documentsExamined:
        result.executionStats.totalDocsExamined,

      indexKeysExamined:
        result.executionStats.totalKeysExamined,

      executionTimeMs:
        result.executionStats.executionTimeMillis,
    });

    console.log("\nWinning query plan:");

    console.dir(
      result.queryPlanner.winningPlan,
      { depth: null }
    );

  } catch (error) {
    console.error(error.message);
    process.exitCode = 1;

  } finally {
    await mongoose.disconnect();
  }
}

checkIndexes();