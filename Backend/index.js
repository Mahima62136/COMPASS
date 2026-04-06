import 'dotenv/config';
import Fastify from 'fastify';
import mongoose from 'mongoose';
import fastifyHelmet from '@fastify/helmet';
import fastifyCors from '@fastify/cors';
import fastifyRateLimit from '@fastify/rate-limit';
import fastifyCookie from '@fastify/cookie';
import jwtPlugin from './plugins/jwt.js';
import authRoutes from './routes/authRoutes.js';

const fastify = Fastify({
    logger: true // Logs requests for monitoring
});

// Security Hardening: Set secure HTTP headers
fastify.register(fastifyHelmet);

// Security Hardening: Prevent Cross-Origin attacks
fastify.register(fastifyCors, {
    origin: process.env.CLIENT_ORIGIN,
    credentials: true // Allow cookies to be sent
});

// Security Hardening: Global Rate Limiting
fastify.register(fastifyRateLimit, {
    max: 100,
    timeWindow: '1 minute'
});

// Cookie Support (needed for JWT in cookies)
fastify.register(fastifyCookie, {
    secret: process.env.COOKIE_SECRET 
});

// JWT Plugin
fastify.register(jwtPlugin);

// Auth Routes
fastify.register(authRoutes);

// Database Connection
const start = async () => {
    try {
        await mongoose.connect(process.env.MONGODB_URI );
        console.log('MongoDB connected');
        
        const port = process.env.PORT ;
        await fastify.listen({ port, host: '0.0.0.0' });
        console.log(`Server is running on port ${port}`);
    } catch (err) {
        if (err.code === 'EADDRINUSE') {
            console.error('\n' + '='.repeat(50));
            console.error(`ERROR: Port ${process.env.PORT || 3000} is already in use.`);
            console.error(`A server is likely already running on this port. Please close other terminal windows or kill the process using port ${process.env.PORT || 3000}.`);
            console.error('='.repeat(50) + '\n');
        } else {
            fastify.log.error(err);
        }

        // In development, we don't want the terminal window to close immediately
        if (process.env.NODE_ENV !== 'production') {
            console.log('Process will exit in 5 seconds...');
            setTimeout(() => process.exit(1), 5000);
        } else {
            process.exit(1);
        }
    }
};

start();
