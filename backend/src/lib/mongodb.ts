import type * as DnsModule from "node:dns";
import mongoose from "mongoose";
import { KnowledgeEntryModel, MaterialModel } from "@/models";
import { SEED_KNOWLEDGE_BASE, SEED_MATERIALS } from "@/lib/seed-data";

const globalForMongo = globalThis as unknown as {
  mongooseConn: typeof mongoose | undefined;
  mongoosePromise: Promise<typeof mongoose> | undefined;
  seededPromise: Promise<void> | undefined;
  loggedConnected: boolean | undefined;
};

function getMongoUri(): string {
  const configured = process.env.MONGODB_URI?.trim();
  if (!configured && process.env.NODE_ENV === "production") {
    console.warn("[CraftBox-AI Backend] MONGODB_URI is not set in production environment.");
  }
  return configured || "mongodb://127.0.0.1:27017/craftbox-ai";
}

async function loadNodeDns(): Promise<typeof DnsModule> {
  return (await import(/* webpackIgnore: true */ "node:dns")) as typeof DnsModule;
}

async function ensureSrvDnsResolver(uri: string): Promise<void> {
  if (!uri.startsWith("mongodb+srv://")) return;
  const dns = await loadNodeDns();
  const servers = dns.getServers();
  const onlyLoopback =
    servers.length === 0 || servers.every((s) => s === "127.0.0.1" || s === "::1");
  if (onlyLoopback) {
    dns.setServers(["8.8.8.8", "1.1.1.1"]);
  }
}

async function resolveSrvToDirectUri(uri: string): Promise<string> {
  const dns = await loadNodeDns();
  const parsed = new URL(uri);
  const resolver = new dns.promises.Resolver();
  resolver.setServers(["8.8.8.8", "1.1.1.1"]);

  const srvRecords = await resolver.resolveSrv(`_mongodb._tcp.${parsed.hostname}`);
  if (!srvRecords.length) {
    throw new Error(`No SRV records found for ${parsed.hostname}`);
  }

  const params = new URLSearchParams();
  params.set("tls", "true");
  try {
    const txtRecords = await resolver.resolveTxt(parsed.hostname);
    for (const chunk of txtRecords) {
      const txtParams = new URLSearchParams(chunk.join(""));
      txtParams.forEach((v, k) => params.set(k, v));
    }
  } catch {
    // TXT record is optional
  }

  parsed.searchParams.forEach((v, k) => params.set(k, v));

  const auth =
    parsed.username || parsed.password
      ? `${parsed.username}:${parsed.password}@`
      : "";
  const hosts = srvRecords.map((r) => `${r.name}:${r.port}`).join(",");
  const dbPath = parsed.pathname && parsed.pathname !== "/" ? parsed.pathname : "/";
  const qs = params.toString();
  return `mongodb://${auth}${hosts}${dbPath}${qs ? `?${qs}` : ""}`;
}

export async function connectMongo(): Promise<typeof mongoose> {
  if (globalForMongo.mongooseConn && mongoose.connection.readyState === 1) {
    return globalForMongo.mongooseConn;
  }

  if (!globalForMongo.mongoosePromise) {
    const uri = getMongoUri();
    const connectOpts = {
      bufferCommands: false,
      serverSelectionTimeoutMS: 8000,
      connectTimeoutMS: 8000,
    };
    globalForMongo.mongoosePromise = (async () => {
      await ensureSrvDnsResolver(uri);
      try {
        return await mongoose.connect(uri, connectOpts);
      } catch (err) {
        const msg = err instanceof Error ? err.message : String(err);
        if (uri.startsWith("mongodb+srv://") && (msg.includes("querySrv") || msg.includes("ECONNREFUSED"))) {
          const directUri = await resolveSrvToDirectUri(uri);
          return await mongoose.connect(directUri, connectOpts);
        }
        throw err;
      }
    })()
      .then((conn) => {
        globalForMongo.mongooseConn = conn;
        if (!globalForMongo.loggedConnected) {
          globalForMongo.loggedConnected = true;
          const dbName = conn.connection.name || "craftbox-ai";
          console.log(`[CraftBox-AI Backend] MongoDB is connected and working (db: ${dbName})`);
        }
        return conn;
      })
      .catch((err) => {
        globalForMongo.mongoosePromise = undefined;
        throw err;
      });
  }

  return globalForMongo.mongoosePromise;
}

export async function ensureSeeded(): Promise<void> {
  await connectMongo();

  if (!globalForMongo.seededPromise) {
    globalForMongo.seededPromise = (async () => {
      for (const m of SEED_MATERIALS) {
        await MaterialModel.updateOne(
          { slug: m.slug },
          {
            $set: {
              availableColors: m.availableColors,
              compatibleShapes: m.compatibleShapes,
            },
            $setOnInsert: {
              slug: m.slug,
              name: m.name,
              description: m.description,
              malleability: m.malleability,
              constructionTechniques: m.constructionTechniques,
              dryingConstraints: m.dryingConstraints,
              defaultColor: m.defaultColor,
              textureType: m.textureType,
              finishRoughness: m.finishRoughness,
              finishMetalness: m.finishMetalness,
              finishClearcoat: m.finishClearcoat,
              transmission: m.transmission,
              promptHints: m.promptHints,
            },
          },
          { upsert: true }
        );
      }

      const kbCount = await KnowledgeEntryModel.countDocuments();
      if (kbCount === 0) {
        await KnowledgeEntryModel.insertMany(
          SEED_KNOWLEDGE_BASE.map((entry) => ({
            materialSlug: entry.materialSlug,
            title: entry.title,
            category: entry.category,
            patternType: entry.patternType,
            techniques: entry.techniques,
            designRules: entry.designRules,
            symbolicMeanings: entry.symbolicMeanings,
            stepsSummary: entry.stepsSummary,
          }))
        );
      }
    })().catch((err) => {
      globalForMongo.seededPromise = undefined;
      throw err;
    });
  }

  return globalForMongo.seededPromise;
}

