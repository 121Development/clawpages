import { Hono } from 'hono';

export const App = new Hono<{ Bindings: Env }>();

// Health check
App.get('/', async (c) => {
    return c.json({
        message: 'Clawpages Data Service',
        status: 'ok'
    })
})
