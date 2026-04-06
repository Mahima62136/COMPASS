import React, { useState, useEffect, useRef } from 'react';
import { useAuth } from '../context/AuthContext';
import { LogOut, Send, Plus, MessageSquare, User, Sun, Moon, Trash2 } from 'lucide-react';
import { useNavigate } from 'react-router-dom';
import axios from 'axios';

interface Message {
  role: 'user' | 'assistant';
  content: string;
}

interface ChatSession {
  id: string;
  title: string;
  messages: Message[];
}

const ChatPage = () => {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const [sessions, setSessions] = useState<ChatSession[]>([]);
  const [activeSessionId, setActiveSessionId] = useState<string | null>(null);
  const [input, setInput] = useState('');
  const [isLoading, setIsLoading] = useState(false);
  const [theme, setTheme] = useState<'light' | 'dark'>('light');
  const messagesEndRef = useRef<HTMLDivElement>(null);

  // Consistency: Match the IP used in your LoginPage
  const API_BASE_URL = 'http://192.168.159.1:3000';

  useEffect(() => {
    const saved = localStorage.getItem('compass_sessions');
    if (saved) {
      try {
        const parsed = JSON.parse(saved);
        if (Array.isArray(parsed) && parsed.length > 0) {
          setSessions(parsed);
          setActiveSessionId(parsed[0].id);
        } else {
          createNewChat();
        }
      } catch (e) {
        createNewChat();
      }
    } else {
      createNewChat();
    }

    const savedTheme = localStorage.getItem('theme') as 'light' | 'dark';
    if (savedTheme) {
      setTheme(savedTheme);
      document.documentElement.setAttribute('data-theme', savedTheme);
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('compass_sessions', JSON.stringify(sessions));
    scrollToBottom();
  }, [sessions]);

  const scrollToBottom = () => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  };

  const toggleTheme = () => {
    const newTheme = theme === 'light' ? 'dark' : 'light';
    setTheme(newTheme);
    localStorage.setItem('theme', newTheme);
    document.documentElement.setAttribute('data-theme', newTheme);
  };

  const createNewChat = () => {
    const newSession: ChatSession = {
      id: Date.now().toString(),
      title: 'New Session',
      messages: []
    };
    setSessions(prev => [newSession, ...prev]);
    setActiveSessionId(newSession.id);
  };

  const deleteSession = (e: React.MouseEvent, id: string) => {
    e.stopPropagation();
    const updatedSessions = sessions.filter(s => s.id !== id);
    setSessions(updatedSessions);
    if (activeSessionId === id) {
      setActiveSessionId(updatedSessions.length > 0 ? updatedSessions[0].id : null);
    }
  };

  const handleSend = async () => {
    if (!input.trim() || isLoading) return;

    // Ensure we have an active session
    let targetSessionId = activeSessionId;
    if (!targetSessionId) {
      if (sessions.length > 0) {
        targetSessionId = sessions[0].id;
        setActiveSessionId(targetSessionId);
      } else {
        // This case should be handled by createNewChat on mount, 
        // but just in case we create one here
        const newSession: ChatSession = {
          id: Date.now().toString(),
          title: 'New Session',
          messages: []
        };
        setSessions(prev => [newSession, ...prev]);
        setActiveSessionId(newSession.id);
        targetSessionId = newSession.id;
      }
    }

    const messageText = input.trim();
    const userMsg: Message = { role: 'user', content: messageText };
    
    const currentSession = sessions.find(s => s.id === targetSessionId) || { messages: [] };
    
    const updatedMessages = [...currentSession.messages, userMsg];
    
    // UI Update: Show user message immediately
    setSessions(prev => prev.map(s => 
      s.id === targetSessionId 
        ? { ...s, messages: updatedMessages, title: s.messages.length === 0 ? messageText.substring(0, 30) : s.title } 
        : s
    ));
    
    setInput('');
    setIsLoading(true);

    try {
      const response = await axios.post(`${API_BASE_URL}/auth/chat`, {
        message: messageText,
        history: currentSession.messages
      }, {
        headers: { Authorization: `Bearer ${localStorage.getItem('token')}` }
      });

      const assistantMsg: Message = { role: 'assistant', content: response.data.response };
      setSessions(prev => prev.map(s => 
        s.id === targetSessionId ? { ...s, messages: [...updatedMessages, assistantMsg] } : s
      ));
    } catch (err: any) {
      console.error("Chat Error:", err);
      const serverErrorMessage = err.response?.data?.error || "I'm currently experiencing some connectivity issues. Please try again later.";
      const errorMsg: Message = { 
        role: 'assistant', 
        content: serverErrorMessage
      };
      setSessions(prev => prev.map(s => 
        s.id === targetSessionId ? { ...s, messages: [...updatedMessages, errorMsg] } : s
      ));
    } finally {
      setIsLoading(false);
    }
  };

  const activeSession = sessions.find(s => s.id === activeSessionId);

  return (
    <div className="chat-layout">
      {/* Sidebar */}
      <div className="chat-sidebar">
        <div className="sidebar-header">
          <div style={{ display: 'flex', alignItems: 'center', gap: '0.75rem' }}>
            <div style={{ background: 'var(--primary)', color: 'white', padding: '0.4rem', borderRadius: '0.4rem' }}>
              <MessageSquare size={18} />
            </div>
            <h2 style={{ fontSize: '1.1rem', fontWeight: 700 }}>COMPASS AI</h2>
          </div>
        </div>

        <button className="new-chat-btn" onClick={createNewChat}>
          <Plus size={18} /> New Session
        </button>

        <div className="chat-history-list">
          {sessions.map(s => (
            <div 
              key={s.id} 
              className={`history-item ${activeSessionId === s.id ? 'active' : ''}`}
              onClick={() => setActiveSessionId(s.id)}
              style={{ position: 'relative', paddingRight: '2.5rem' }}
            >
              <MessageSquare size={16} style={{ flexShrink: 0 }} />
              <span style={{ overflow: 'hidden', textOverflow: 'ellipsis' }}>{s.title}</span>
              <Trash2 
                size={14} 
                className="delete-icon"
                onClick={(e) => deleteSession(e, s.id)}
                style={{ position: 'absolute', right: '10px', opacity: 0.6 }}
              />
            </div>
          ))}
        </div>

        <div className="sidebar-footer">
          <div className="footer-item" onClick={toggleTheme}>
            {theme === 'light' ? <Moon size={18} /> : <Sun size={18} />}
            {theme === 'light' ? 'Dark Mode' : 'Light Mode'}
          </div>
          <div className="footer-item" onClick={logout}>
            <LogOut size={18} /> Logout
          </div>
          <div style={{ padding: '0.75rem', fontSize: '0.85rem', color: 'var(--text-muted)', display: 'flex', alignItems: 'center', gap: '0.5rem' }}>
            <User size={16} /> {user?.name}
          </div>
        </div>
      </div>

      {/* Main Area */}
      <div className="chat-main">
        <div className="messages-container">
          {!activeSession || activeSession.messages.length === 0 ? (
            <div style={{ flex: 1, display: 'flex', flexDirection: 'column', alignItems: 'center', justifyContent: 'center', textAlign: 'center', gap: '1rem', opacity: 0.8 }}>
              <div style={{ background: 'var(--primary)', color: 'white', padding: '1.5rem', borderRadius: '1rem', marginBottom: '1rem' }}>
                <MessageSquare size={48} />
              </div>
              <h1>How are you feeling today?</h1>
              <p style={{ maxWidth: '400px', color: 'var(--text-muted)' }}>
                I am COMPASS, your mental health companion. 
                I'm here to listen and support you in a safe, non-judgmental space.
              </p>
            </div>
          ) : (
            activeSession.messages.map((msg, idx) => (
              <div 
                key={idx} 
                className="message"
                style={{ 
                  display: 'flex', 
                  flexDirection: msg.role === 'user' ? 'row-reverse' : 'row',
                  gap: '1rem',
                  alignItems: 'flex-start',
                  marginBottom: '1rem'
                }}
              >
                <div className="message-avatar" style={{ background: msg.role === 'user' ? '#10b981' : 'var(--primary)', color: 'white' }}>
                  {msg.role === 'user' ? 'U' : 'C'}
                </div>
                <div 
                  className="message-content" 
                  style={{ 
                    textAlign: 'left',
                    background: msg.role === 'user' ? 'var(--msg-sent)' : 'var(--msg-received)',
                    padding: '0.75rem 1rem',
                    borderRadius: '0.75rem',
                    color: msg.role === 'user' ? 'white' : 'var(--text-main)',
                    maxWidth: '80%'
                  }}
                >
                  {msg.content}
                </div>
              </div>
            ))
          )}
          {isLoading && (
            <div className="message" style={{ display: 'flex', gap: '1rem' }}>
              <div className="message-avatar" style={{ background: 'var(--primary)', color: 'white' }}>C</div>
              <div className="message-content" style={{ opacity: 0.5, background: 'var(--msg-received)', padding: '0.75rem 1rem', borderRadius: '0.75rem' }}>
                COMPASS is thinking...
              </div>
            </div>
          )}
          <div ref={messagesEndRef} />
        </div>

        <div className="chat-input-container">
          <div className="chat-input-wrapper">
            <input 
              className="chat-input" 
              placeholder="Talk to COMPASS..." 
              value={input}
              onChange={(e) => setInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter' && !e.shiftKey) {
                  e.preventDefault();
                  handleSend();
                }
              }}
            />
            <button 
              onClick={handleSend}
              style={{ background: 'none', border: 'none', cursor: 'pointer', color: input.trim() ? 'var(--primary)' : 'var(--text-muted)' }}
              disabled={!input.trim() || isLoading}
            >
              <Send size={20} />
            </button>
          </div>
          <p style={{ textAlign: 'center', fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '1rem' }}>
            COMPASS provides support but is not a replacement for professional medical advice.
          </p>
        </div>
      </div>
    </div>
  );
};

export default ChatPage;
