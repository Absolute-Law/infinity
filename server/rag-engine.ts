import { db } from "./db";
import { ragDocuments, ragChunks } from "@shared/schema";
import { eq, desc } from "drizzle-orm";

export class RAGEngine {
  private static instance: RAGEngine | null = null;

  static getInstance(): RAGEngine {
    if (!RAGEngine.instance) RAGEngine.instance = new RAGEngine();
    return RAGEngine.instance;
  }

  chunkText(text: string, chunkSize = 500, overlap = 100): string[] {
    const chunks: string[] = [];
    let start = 0;
    while (start < text.length) {
      const end = Math.min(start + chunkSize, text.length);
      let breakPoint = end;
      if (end < text.length) {
        const lastPeriod = text.lastIndexOf('.', end);
        const lastNewline = text.lastIndexOf('\n', end);
        const bestBreak = Math.max(lastPeriod, lastNewline);
        if (bestBreak > start + chunkSize * 0.5) breakPoint = bestBreak + 1;
      }
      chunks.push(text.slice(start, breakPoint).trim());
      start = breakPoint - overlap;
      if (start >= text.length) break;
    }
    return chunks.filter(c => c.length > 20);
  }

  extractKeywords(text: string): string[] {
    const stopWords = new Set(["the", "a", "an", "is", "are", "was", "were", "be", "been", "being", "have", "has", "had", "do", "does", "did", "will", "would", "could", "should", "may", "might", "can", "shall", "must", "in", "on", "at", "to", "for", "of", "with", "by", "from", "about", "into", "through", "during", "before", "after", "above", "below", "between", "under", "over", "it", "its", "this", "that", "these", "those", "i", "me", "my", "we", "our", "you", "your", "he", "him", "his", "she", "her", "they", "them", "their", "and", "or", "but", "not", "no", "if", "then", "so", "as", "up", "out", "just", "also", "very", "much", "more", "most", "only", "than", "too", "own", "same", "other", "each", "every", "all", "any", "both", "few", "some", "such",
      "هو", "هي", "هم", "في", "على", "من", "إلى", "عن", "مع", "هذا", "هذه", "ذلك", "تلك", "التي", "الذي", "و", "أو", "لا", "لم", "لن", "قد", "كان", "كانت", "ما", "أن", "إن", "ثم", "بعد", "قبل", "كل", "بعض", "أي"
    ]);

    const words = text.toLowerCase()
      .replace(/[^\w\u0600-\u06FF\s]/g, '')
      .split(/\s+/)
      .filter(w => w.length > 2 && !stopWords.has(w));

    const freq = new Map<string, number>();
    for (const w of words) freq.set(w, (freq.get(w) || 0) + 1);

    return Array.from(freq.entries())
      .sort((a, b) => b[1] - a[1])
      .slice(0, 20)
      .map(([word]) => word);
  }

  async addDocument(params: { userId?: string; title: string; content: string; source?: string; fileType?: string; tags?: string[] }): Promise<{ documentId: string; chunkCount: number }> {
    const chunks = this.chunkText(params.content);
    const totalTokens = Math.ceil(params.content.length / 4);

    const [doc] = await db.insert(ragDocuments).values({
      userId: params.userId,
      title: params.title,
      content: params.content,
      source: params.source || "upload",
      fileType: params.fileType || "text",
      chunkCount: chunks.length,
      totalTokens,
      tags: params.tags || [],
    }).returning();

    if (chunks.length > 0) {
      await db.insert(ragChunks).values(
        chunks.map((chunk, index) => ({
          documentId: doc.id,
          chunkIndex: index,
          content: chunk,
          keywords: this.extractKeywords(chunk),
        }))
      );
    }

    return { documentId: doc.id, chunkCount: chunks.length };
  }

  async search(query: string, limit = 5, userId?: string): Promise<Array<{ chunk: string; documentTitle: string; documentId: string; score: number }>> {
    const queryKeywords = this.extractKeywords(query);
    if (queryKeywords.length === 0) return [];

    const allChunks = await db
      .select({
        chunkId: ragChunks.id,
        content: ragChunks.content,
        keywords: ragChunks.keywords,
        documentId: ragChunks.documentId,
        documentTitle: ragDocuments.title,
        docUserId: ragDocuments.userId,
      })
      .from(ragChunks)
      .innerJoin(ragDocuments, eq(ragChunks.documentId, ragDocuments.id))
      .orderBy(desc(ragDocuments.createdAt))
      .limit(500);

    const filtered = userId
      ? allChunks.filter(c => !c.docUserId || c.docUserId === userId)
      : allChunks;

    const scored = filtered.map(chunk => {
      const chunkKeywords = (chunk.keywords as string[]) || [];
      const contentLower = chunk.content.toLowerCase();
      let score = 0;

      for (const kw of queryKeywords) {
        if (chunkKeywords.includes(kw)) score += 3;
        if (contentLower.includes(kw)) score += 2;
      }

      const queryLower = query.toLowerCase();
      if (contentLower.includes(queryLower)) score += 10;

      const matchCount = queryKeywords.filter(kw => contentLower.includes(kw)).length;
      if (matchCount >= 3) score += 5;

      return {
        chunk: chunk.content,
        documentTitle: chunk.documentTitle,
        documentId: chunk.documentId,
        score,
      };
    });

    return scored
      .filter(s => s.score > 0)
      .sort((a, b) => b.score - a.score)
      .slice(0, limit);
  }

  async getDocuments(userId?: string): Promise<any[]> {
    if (userId) {
      return db.select().from(ragDocuments).where(eq(ragDocuments.userId, userId)).orderBy(desc(ragDocuments.createdAt));
    }
    return db.select().from(ragDocuments).orderBy(desc(ragDocuments.createdAt));
  }

  async deleteDocument(documentId: string): Promise<boolean> {
    await db.delete(ragChunks).where(eq(ragChunks.documentId, documentId));
    const result = await db.delete(ragDocuments).where(eq(ragDocuments.id, documentId)).returning();
    return result.length > 0;
  }

  async getDocument(documentId: string): Promise<any> {
    const [doc] = await db.select().from(ragDocuments).where(eq(ragDocuments.id, documentId));
    return doc || null;
  }

  buildContext(results: Array<{ chunk: string; documentTitle: string; score: number }>): string {
    if (results.length === 0) return "";

    let context = "\n\n[RAG Knowledge Base Context]\n";
    context += "The following information was retrieved from the user's knowledge base:\n\n";

    for (let i = 0; i < results.length; i++) {
      const result = results[i];
      context += `--- Source ${i + 1}: "${result.documentTitle}" (relevance: ${result.score}) ---\n`;
      context += result.chunk + "\n\n";
    }

    context += "Use the above context to inform your response when relevant. Cite the source document when using specific information.\n";

    return context;
  }
}

export const ragEngine = RAGEngine.getInstance();
