/**
 * Categoriser functions for analyzing article content and assigning categories/tags
 *
 * QUEUE CONSUMER for CATEGORISER_QUEUE
 * Receives: ParsedItemMessage (from parser)
 * Produces: CategorisedItemMessage (to similarity queue)
 */

/**
 * QUEUE CONSUMER HANDLER for CATEGORISER_QUEUE
 * This is the entry point for categorizing parsed articles
 *
 * To be implemented in next prompt
 */
export async function processCategoriserQueue(
  batch: MessageBatch,
  env: {
    CONVEX_URL: string;
    CONVEX_DEPLOY_KEY: string;
    SIMILARITY_QUEUE: Queue;
  }
): Promise<void> {
  console.log(`[CATEGORISER QUEUE] Processing ${batch.messages.length} messages`);

  for (const message of batch.messages) {
    try {
      const item = message.body as any;
      console.log(`[CATEGORISER] Processing item: ${item.title.substring(0, 50)}...`);

      // TODO: Implement categorization logic
      // 1. Analyze contentText to extract categories
      // 2. Extract tags from content
      // 3. Update Convex with categories and tags
      // 4. Send to SIMILARITY_QUEUE

      message.ack();
      console.log(`[CATEGORISER] ✅ Successfully categorized: ${item.title.substring(0, 50)}...`);
    } catch (error: any) {
      console.error(`[CATEGORISER] ❌ Error processing message:`, error);
      message.retry();
    }
  }
}
