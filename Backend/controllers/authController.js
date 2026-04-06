import User from '../models/userModel.js';

const MAX_LOGIN_ATTEMPTS = 5;
const LOCK_TIME_MS = 30 * 60 * 1000; // 30 minutes

const handleFailedLogin = async (user) => {
    user.loginAttempts += 1;
    if (user.loginAttempts >= MAX_LOGIN_ATTEMPTS) {
        user.lockUntil = Date.now() + LOCK_TIME_MS;
    }
    await user.save();
};

const handleSuccessfulLogin = async (user) => {
    user.loginAttempts = 0;
    user.lockUntil = undefined;
    await user.save();
};

export const signup = async (request, reply) => {
    try {
        const { name, email, password } = request.body;
        
        if (!email) {
            return reply.status(400).send({ error: 'Email is required' });
        }

        const normalizedEmail = email.toLowerCase().trim();
        console.log(`Signup attempt for: ${normalizedEmail}`);

        // Check if user already exists
        const existingUser = await User.findOne({ email: normalizedEmail });
        if (existingUser) {
            console.log(`Conflict: User ${normalizedEmail} exists.`);
            return reply.status(409).send({ 
                error: 'Email already in use',
                detail: `A user with the email ${normalizedEmail} is already registered.`
            });
        }

        const user = await User.create({ name, email: normalizedEmail, password });
        console.log(`User created successfully: ${user.email}`);
        
        const userObj = user.toObject();
        delete userObj.password;

        return reply.status(201).send({ message: 'User registered successfully', user: userObj });
    } catch (err) {
        request.log.error(err);

        // Handle Mongoose Validation Error
        if (err.name === 'ValidationError') {
            const messages = Object.values(err.errors).map(val => val.message);
            return reply.status(400).send({ 
                error: 'Validation failed',
                details: messages
            });
        }

        // Handle MongoDB duplicate key error
        if (err.code === 11000) {
            return reply.status(409).send({ 
                error: 'Email already in use',
                detail: 'The email provided is already registered.'
            });
        }

        // Provide more context for 500 error during development
        return reply.status(500).send({ 
            error: 'Internal Server Error',
            message: process.env.NODE_ENV === 'development' ? err.message : 'Something went wrong'
        });
    }
};

export const login = async (request, reply) => {
    try {
        const { email, password } = request.body;

        const user = await User.findOne({ email }).select('+password');
        if (!user) {
            // Generic error for security: don't reveal if email exists
            return reply.status(401).send({ error: 'Invalid email or password' });
        }

        // Check if account is locked
        if (user.lockUntil && user.lockUntil > Date.now()) {
            const minutesRemaining = Math.ceil((user.lockUntil - Date.now()) / 60000);
            return reply.status(403).send({ 
                error: `Account is locked. Try again in ${minutesRemaining} minutes.` 
            });
        }

        const isMatch = await user.comparePassword(password);
        if (!isMatch) {
            await handleFailedLogin(user);
            return reply.status(401).send({ error: 'Invalid email or password' });
        }

        // Successful login
        await handleSuccessfulLogin(user);
        
        const token = await reply.jwtSign({ 
            id: user._id, 
            role: user.role 
        });

        // Use HTTP-only, secure cookies for token storage
        reply.setCookie('token', token, {
            path: '/',
            httpOnly: true,
            secure: process.env.NODE_ENV === 'production',
            sameSite: 'strict',
            maxAge: 3600 // 1 hour
        });

        return reply.send({ message: 'Login successful', token });
    } catch (err) {
        request.log.error(err);
        return reply.status(500).send({ error: 'Internal Server Error' });
    }
};

export const logout = async (request, reply) => {
    reply.clearCookie('token');
    return reply.send({ message: 'Logged out successfully' });
};

export const getMe = async (request, reply) => {
    try {
        const user = await User.findById(request.user.id);
        if (!user) {
            return reply.status(404).send({ error: 'User not found' });
        }
        return reply.send({ user });
    } catch (err) {
        return reply.status(500).send({ error: 'Internal Server Error' });
    }
};
