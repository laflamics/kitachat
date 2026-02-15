import React, { useEffect, useRef, useState } from 'react';
import webrtcService from '../services/webrtcService';

interface LiveCallProps {
  contactId: string;
  contactName: string;
  contactAvatar: string;
  type: 'VOICE' | 'VIDEO';
  isIncoming?: boolean;
  onEndCall: () => void;
  onAccept?: () => void;
  onReject?: () => void;
}

const LiveCall: React.FC<LiveCallProps> = ({ 
  contactId, 
  contactName, 
  contactAvatar,
  type, 
  isIncoming = false,
  onEndCall,
  onAccept,
  onReject
}) => {
  const [isConnecting, setIsConnecting] = useState(!isIncoming);
  const [isMuted, setIsMuted] = useState(false);
  const [isVideoOff, setIsVideoOff] = useState(false);
  const [callDuration, setCallDuration] = useState(0);
  const [callAccepted, setCallAccepted] = useState(false);
  
  const localVideoRef = useRef<HTMLVideoElement>(null);
  const remoteVideoRef = useRef<HTMLVideoElement>(null);
  const durationIntervalRef = useRef<NodeJS.Timeout | null>(null);

  useEffect(() => {
    // Setup remote stream handler
    webrtcService.onRemoteStream((stream) => {
      console.log('Remote stream received');
      if (remoteVideoRef.current) {
        remoteVideoRef.current.srcObject = stream;
      }
      setIsConnecting(false);
      
      // Start call duration timer
      if (!durationIntervalRef.current) {
        durationIntervalRef.current = setInterval(() => {
          setCallDuration(prev => prev + 1);
        }, 1000);
      }
    });

    // Setup call end handler - just close UI, don't call endCall again
    webrtcService.onCallEnd(() => {
      console.log('Call ended, closing UI');
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
      onEndCall();
    });

    // Get local stream and set to local video
    const setupLocalVideo = async () => {
      try {
        const constraints = {
          audio: {
            echoCancellation: true,
            noiseSuppression: true,
            autoGainControl: true
          },
          video: type === 'VIDEO' ? {
            width: { ideal: 1280 },
            height: { ideal: 720 },
            facingMode: 'user'
          } : false
        };
        
        console.log('Setting up local video with constraints:', constraints);
        const stream = await navigator.mediaDevices.getUserMedia(constraints);
        
        if (localVideoRef.current) {
          localVideoRef.current.srcObject = stream;
          console.log('Local video stream set successfully');
        }
      } catch (error: any) {
        console.error('Failed to get local media:', error);
        
        let errorMessage = 'Gagal mengakses kamera/mikrofon.';
        if (error.name === 'NotAllowedError') {
          errorMessage = 'Izin ditolak. Silakan izinkan akses di pengaturan browser.';
        } else if (error.name === 'NotFoundError') {
          errorMessage = 'Kamera atau mikrofon tidak ditemukan.';
        } else if (error.name === 'NotReadableError') {
          errorMessage = 'Kamera/mikrofon sedang digunakan aplikasi lain.';
        }
        
        alert(errorMessage);
        onEndCall();
      }
    };

    if (!isIncoming || callAccepted) {
      setupLocalVideo();
    }

    return () => {
      if (durationIntervalRef.current) {
        clearInterval(durationIntervalRef.current);
      }
    };
  }, [type, isIncoming, callAccepted, onEndCall]);

  const handleAcceptCall = async () => {
    try {
      setCallAccepted(true);
      setIsConnecting(true);
      
      if (onAccept) {
        onAccept();
      }
    } catch (error) {
      console.error('Failed to accept call:', error);
      alert('Failed to accept call');
      onEndCall();
    }
  };

  const handleRejectCall = () => {
    webrtcService.endCall(contactId, true);
    if (onReject) {
      onReject();
    }
    onEndCall();
  };

  const handleEndCall = () => {
    webrtcService.endCall(contactId, true);
    if (durationIntervalRef.current) {
      clearInterval(durationIntervalRef.current);
    }
    onEndCall();
  };

  const toggleMute = () => {
    const newMuted = !isMuted;
    setIsMuted(newMuted);
    webrtcService.toggleAudio(!newMuted);
  };

  const toggleVideo = () => {
    const newVideoOff = !isVideoOff;
    setIsVideoOff(newVideoOff);
    webrtcService.toggleVideo(!newVideoOff);
  };

  const formatDuration = (seconds: number) => {
    const mins = Math.floor(seconds / 60);
    const secs = seconds % 60;
    return `${mins.toString().padStart(2, '0')}:${secs.toString().padStart(2, '0')}`;
  };

  // Incoming call UI
  if (isIncoming && !callAccepted) {
    return (
      <div className="fixed inset-0 z-50 bg-gradient-to-b from-slate-900 to-slate-950 flex flex-col items-center justify-center px-6">
        <div className="flex flex-col items-center space-y-6 mb-12">
          <div className="relative animate-pulse">
            <img 
              src={contactAvatar} 
              alt={contactName} 
              className="w-32 h-32 rounded-full border-4 border-indigo-500 shadow-2xl"
            />
            <div className="absolute inset-0 rounded-full border-4 border-indigo-400 animate-ping"></div>
          </div>
          <h2 className="text-white text-3xl font-bold">{contactName}</h2>
          <p className="text-slate-400 text-lg">
            Incoming {type === 'VIDEO' ? 'Video' : 'Voice'} Call
          </p>
        </div>

        <div className="flex items-center space-x-8">
          <button 
            onClick={handleRejectCall}
            className="w-20 h-20 bg-red-600 rounded-full flex items-center justify-center text-white text-2xl hover:bg-red-700 transition-all transform hover:scale-110 shadow-lg"
          >
            <i className="fas fa-phone-slash"></i>
          </button>
          
          <button 
            onClick={handleAcceptCall}
            className="w-20 h-20 bg-green-600 rounded-full flex items-center justify-center text-white text-2xl hover:bg-green-700 transition-all transform hover:scale-110 shadow-lg animate-bounce"
          >
            <i className="fas fa-phone"></i>
          </button>
        </div>
      </div>
    );
  }

  // Active call UI
  return (
    <div className="fixed inset-0 z-50 bg-slate-950 flex flex-col">
      {/* Video containers */}
      {type === 'VIDEO' && (
        <div className="flex-1 relative">
          {/* Remote video (full screen) */}
          <video 
            ref={remoteVideoRef} 
            autoPlay 
            playsInline
            className="w-full h-full object-cover bg-slate-900"
          />
          
          {/* Local video (picture-in-picture) */}
          <video 
            ref={localVideoRef} 
            autoPlay 
            muted 
            playsInline
            className="absolute top-4 right-4 w-32 h-48 rounded-xl border-2 border-white/20 object-cover bg-slate-800 shadow-2xl"
          />

          {/* Connection status overlay */}
          {isConnecting && (
            <div className="absolute inset-0 bg-black/50 flex items-center justify-center">
              <div className="text-center">
                <div className="w-16 h-16 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4"></div>
                <p className="text-white text-lg">Connecting...</p>
              </div>
            </div>
          )}
        </div>
      )}

      {/* Voice call UI */}
      {type === 'VOICE' && (
        <div className="flex-1 flex flex-col items-center justify-center bg-gradient-to-b from-indigo-900 to-slate-950">
          <div className="flex flex-col items-center space-y-6">
            <img 
              src={contactAvatar} 
              alt={contactName} 
              className="w-32 h-32 rounded-full border-4 border-indigo-400 shadow-2xl"
            />
            <h2 className="text-white text-3xl font-bold">{contactName}</h2>
            <p className="text-indigo-300 text-lg">
              {isConnecting ? 'Connecting...' : 'Call Active'}
            </p>
            <p className="text-white text-2xl font-mono">
              {formatDuration(callDuration)}
            </p>
          </div>
        </div>
      )}

      {/* Call controls */}
      <div className="p-8 bg-slate-900/80 backdrop-blur-xl border-t border-slate-800">
        <div className="max-w-md mx-auto">
          {/* Call info */}
          {type === 'VIDEO' && (
            <div className="text-center mb-6">
              <h3 className="text-white text-xl font-semibold">{contactName}</h3>
              <p className="text-slate-400 text-sm">
                {isConnecting ? 'Connecting...' : formatDuration(callDuration)}
              </p>
            </div>
          )}

          {/* Control buttons */}
          <div className="flex items-center justify-center space-x-6">
            <button 
              onClick={toggleMute}
              className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${
                isMuted 
                  ? 'bg-red-500 text-white' 
                  : 'bg-slate-800 text-white hover:bg-slate-700'
              }`}
              title={isMuted ? 'Unmute' : 'Mute'}
            >
              <i className={`fas ${isMuted ? 'fa-microphone-slash' : 'fa-microphone'}`}></i>
            </button>
            
            {type === 'VIDEO' && (
              <button 
                onClick={toggleVideo}
                className={`w-14 h-14 rounded-full flex items-center justify-center transition-all ${
                  isVideoOff 
                    ? 'bg-red-500 text-white' 
                    : 'bg-slate-800 text-white hover:bg-slate-700'
                }`}
                title={isVideoOff ? 'Turn on camera' : 'Turn off camera'}
              >
                <i className={`fas ${isVideoOff ? 'fa-video-slash' : 'fa-video'}`}></i>
              </button>
            )}

            <button 
              onClick={handleEndCall}
              className="w-16 h-16 bg-red-600 rounded-full flex items-center justify-center text-white text-xl hover:bg-red-700 transition-all transform hover:scale-110 shadow-lg"
              title="End call"
            >
              <i className="fas fa-phone-slash"></i>
            </button>

            <button 
              className="w-14 h-14 bg-slate-800 rounded-full flex items-center justify-center text-white hover:bg-slate-700 transition-all"
              title="Speaker"
            >
              <i className="fas fa-volume-up"></i>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};

export default LiveCall;
