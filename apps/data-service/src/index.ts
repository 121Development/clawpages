import { WorkerEntrypoint } from 'cloudflare:workers';
import { App } from './hono/app';
import { processNewItemsQueue } from './parsers/parser';
// import { processCategoriserQueue } from './categorisers/categoriser'; // Next prompt

export default class DataService extends WorkerEntrypoint<Env> {

	fetch(request: Request) {
		return App.fetch(request, this.env, this.ctx)
	}

	/**
	 * Queue consumer router
	 * Routes queue messages to the appropriate processor
	 */
	async queue(batch: MessageBatch): Promise<void> {
		// Route to parser (NEW_ITEMS_QUEUE consumer)
		// In the future, we can route based on queue name or message type
		await processNewItemsQueue(batch, this.env);

		// TODO: Add routing for categoriser queue when implemented
		// if (batch.queue === 'categoriser-queue') {
		//   await processCategoriserQueue(batch, this.env);
		// }
	}
}

export { AftonbladetFeedDurableObject } from "../durable-objects/aftonbladet-feed-do"