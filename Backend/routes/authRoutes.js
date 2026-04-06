import { signup, login, logout, getMe } from '../controllers/authController.js';
import { getChatResponse } from '../controllers/chatController.js';

const authRoutes = async (fastify, options) => {
    // Signup Schema
    const signupSchema = {
        body: {
            type: 'object',
            required: ['name', 'email', 'password'],
            properties: {
                name: { type: 'string', minLength: 2 },
                email: { type: 'string', format: 'email' },
                password: { type: 'string', minLength: 8 }
            }
        }
    };

    // Login Schema
    const loginSchema = {
        body: {
            type: 'object',
            required: ['email', 'password'],
            properties: {
                email: { type: 'string', format: 'email' },
                password: { type: 'string' }
            }
        }
    };

    // Apply strict rate limiting to auth routes
    fastify.register(async (instance) => {
        instance.post('/signup', { schema: signupSchema }, signup);
        instance.post('/login', { 
            schema: loginSchema,
            config: {
                rateLimit: {
                    max: 5,
                    timeWindow: '1 minute'
                }
            }
        }, login);
        instance.post('/logout', logout);
        instance.get('/me', { preValidation: [fastify.authenticate] }, getMe);
        
        // COMPASS AI Route
        instance.post('/chat', { preValidation: [instance.authenticate] }, getChatResponse);
    }, { prefix: '/auth' });
};

export default authRoutes;
