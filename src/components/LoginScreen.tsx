import React, { useState } from 'react';
import { loginUser, registerUser } from '../services/authService';

interface LoginScreenProps {
  onLoginSuccess: () => void;
}

const LoginScreen: React.FC<LoginScreenProps> = ({ onLoginSuccess }) => {
  const [isLogin, setIsLogin] = useState(true);
  const [name, setName] = useState('');
  const [privateKey, setPrivateKey] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [generatedKey, setGeneratedKey] = useState('');
  const [showKeyModal, setShowKeyModal] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError('');

    try {
      if (isLogin) {
        await loginUser(privateKey);
        onLoginSuccess();
      } else {
        const response = await registerUser(name);
        setGeneratedKey(response.user.private_key);
        setShowKeyModal(true);
      }
    } catch (err: any) {
      setError(err.response?.data?.error || 'An error occurred');
    } finally {
      setLoading(false);
    }
  };

  const handleKeySaved = () => {
    setShowKeyModal(false);
    onLoginSuccess();
  };

  const copyToClipboard = () => {
    navigator.clipboard.writeText(generatedKey);
  };

  return (
    <div className="flex items-center justify-center h-screen bg-slate-950">
      {/* Private Key Modal */}
      {showKeyModal && (
        <div className="fixed inset-0 z-50 bg-black/80 flex items-center justify-center p-4">
          <div className="bg-slate-900 rounded-2xl border border-slate-800 p-8 max-w-md w-full">
            <div className="text-center mb-6">
              <div className="w-16 h-16 bg-indigo-600 rounded-full flex items-center justify-center mx-auto mb-4">
                <i className="fas fa-key text-2xl text-white"></i>
              </div>
              <h2 className="text-2xl font-bold text-white mb-2">Your Private Key</h2>
              <p className="text-slate-400 text-sm">Save this key! It's the only way to access your account.</p>
            </div>

            <div className="bg-slate-950 border border-slate-800 rounded-xl p-6 mb-6">
              <div className="text-center">
                <div className="text-5xl font-bold text-indigo-400 tracking-widest mb-2">
                  {generatedKey}
                </div>
                <button
                  onClick={copyToClipboard}
                  className="text-sm text-slate-400 hover:text-indigo-400 transition-colors flex items-center justify-center mx-auto mt-3"
                >
                  <i className="fas fa-copy mr-2"></i>
                  Copy to clipboard
                </button>
              </div>
            </div>

            <div className="bg-yellow-500/10 border border-yellow-500/20 rounded-lg p-4 mb-6">
              <p className="text-yellow-400 text-sm flex items-start">
                <i className="fas fa-exclamation-triangle mr-2 mt-0.5"></i>
                <span>Write this down! If you lose this key, you'll lose access to your account forever. There's no recovery option.</span>
              </p>
            </div>

            <button
              onClick={handleKeySaved}
              className="w-full py-3 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 transition-colors"
            >
              I've Saved My Key
            </button>
          </div>
        </div>
      )}

      <div className="w-full max-w-md p-8 bg-slate-900 rounded-2xl border border-slate-800">
        <div className="mb-8">
          <div className="w-12 h-12 rounded-xl flex items-center justify-center shadow-lg mb-4 overflow-hidden">
            <img src="/kitachat.png" alt="Kita Chat" className="w-full h-full object-cover" />
          </div>
          <h1 className="text-3xl font-bold text-white mb-2">Kita Chat</h1>
          <p className="text-slate-400">{isLogin ? 'Welcome back' : 'Create anonymous account'}</p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {isLogin ? (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Private Key</label>
              <input
                type="text"
                placeholder="Enter your 5-digit key"
                value={privateKey}
                onChange={(e) => setPrivateKey(e.target.value.replace(/\D/g, '').slice(0, 5))}
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white text-center text-2xl tracking-widest placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                maxLength={5}
                required
              />
              <p className="text-xs text-slate-500 mt-2 text-center">Enter the 5-digit key you received during registration</p>
            </div>
          ) : (
            <div>
              <label className="block text-sm font-medium text-slate-300 mb-2">Display Name</label>
              <input
                type="text"
                placeholder="Enter your name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-800 border border-slate-700 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:border-indigo-500 transition-colors"
                required
              />
              <p className="text-xs text-slate-500 mt-2">No email or phone required. Fully anonymous.</p>
            </div>
          )}

          {error && (
            <div className="p-3 bg-red-500/10 border border-red-500/20 rounded-lg">
              <p className="text-red-400 text-sm">{error}</p>
            </div>
          )}

          <button
            type="submit"
            disabled={loading}
            className="w-full py-2.5 bg-indigo-600 text-white rounded-lg font-semibold hover:bg-indigo-700 disabled:opacity-50 disabled:cursor-not-allowed transition-colors"
          >
            {loading ? (
              <span className="flex items-center justify-center">
                <i className="fas fa-spinner fa-spin mr-2"></i>
                {isLogin ? 'Logging in...' : 'Creating account...'}
              </span>
            ) : isLogin ? (
              'Login'
            ) : (
              'Create Account'
            )}
          </button>
        </form>

        <div className="mt-6 pt-6 border-t border-slate-800">
          <p className="text-center text-slate-400 text-sm">
            {isLogin ? "Don't have an account?" : 'Already have an account?'}
            <button
              onClick={() => {
                setIsLogin(!isLogin);
                setError('');
                setPrivateKey('');
                setName('');
              }}
              className="text-indigo-400 hover:text-indigo-300 ml-2 font-medium transition-colors"
            >
              {isLogin ? 'Sign up' : 'Login'}
            </button>
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginScreen;
