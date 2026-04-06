import fp from 'fastify-plugin';
import fastifyJwt from '@fastify/jwt';

export default fp(async (fastify, opts) => {
    fastify.register(fastifyJwt, {
        secret: process.env.JWT_SECRET || 'supersecretkey-change-this-in-production',
        cookie: {
            cookieName: 'token',
            signed: true // Sign the cookie for extra integrity
        },
        sign: {
            expiresIn: '1h' // Short-lived tokens
        }
    });

    // Simple decorator to check authentication
    fastify.decorate('authenticate', async (request, reply) => {
        try {
            await request.jwtVerify();
        } catch (err) {
            reply.status(401).send({ error: 'Unauthorized: Invalid or expired token' });
        }
    });
});
