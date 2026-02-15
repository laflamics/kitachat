import websocketService from './websocketService';

class WebRTCService {
  private peerConnection: RTCPeerConnection | null = null;
  private localStream: MediaStream | null = null;
  private remoteStream: MediaStream | null = null;
  private onRemoteStreamCallback: ((stream: MediaStream) => void) | null = null;
  private onCallEndCallback: (() => void) | null = null;

  // Free Google STUN server
  private config: RTCConfiguration = {
    iceServers: [
      { urls: 'stun:stun.l.google.com:19302' },
      { urls: 'stun:stun1.l.google.com:19302' },
    ]
  };

  async startCall(contactId: string, isVideo: boolean): Promise<MediaStream> {
    try {
      // Check if browser supports getUserMedia
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser tidak mendukung akses media. Gunakan browser modern seperti Chrome atau Firefox.');
      }

      // Request permissions with proper constraints
      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: isVideo ? {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        } : false
      };

      console.log('Requesting media permissions:', constraints);
      
      // Get local media stream
      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log('Media stream obtained:', this.localStream.getTracks().map(t => `${t.kind}: ${t.label}`));

      // Create peer connection
      this.peerConnection = new RTCPeerConnection(this.config);

      // Add local tracks to peer connection
      this.localStream.getTracks().forEach(track => {
        console.log('Adding track to peer connection:', track.kind, track.label);
        this.peerConnection!.addTrack(track, this.localStream!);
      });

      // Handle ICE candidates
      this.peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          websocketService.sendCallSignaling({
            type: 'ice_candidate',
            to_id: contactId,
            candidate: JSON.stringify(event.candidate)
          });
        }
      };

      // Handle remote stream
      this.peerConnection.ontrack = (event) => {
        console.log('Received remote track:', event.track.kind);
        if (!this.remoteStream) {
          this.remoteStream = new MediaStream();
        }
        this.remoteStream.addTrack(event.track);
        
        if (this.onRemoteStreamCallback) {
          this.onRemoteStreamCallback(this.remoteStream);
        }
      };

      // Create and send offer
      const offer = await this.peerConnection.createOffer();
      await this.peerConnection.setLocalDescription(offer);

      websocketService.sendCallSignaling({
        type: 'call_offer',
        to_id: contactId,
        sdp: offer.sdp || '',
        call_type: isVideo ? 'video' : 'voice'
      });

      return this.localStream;
    } catch (error: any) {
      console.error('Failed to start call:', error);
      
      // Provide user-friendly error messages
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        throw new Error('Izin ditolak. Silakan izinkan akses ke kamera dan mikrofon di pengaturan browser.');
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        throw new Error('Kamera atau mikrofon tidak ditemukan. Pastikan perangkat terhubung dengan benar.');
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        throw new Error('Tidak dapat mengakses kamera/mikrofon. Mungkin sedang digunakan aplikasi lain.');
      } else if (error.name === 'OverconstrainedError') {
        throw new Error('Kamera tidak mendukung resolusi yang diminta.');
      } else if (error.name === 'SecurityError') {
        throw new Error('Akses media diblokir karena alasan keamanan. Gunakan HTTPS atau localhost.');
      }
      
      throw error;
    }
  }

  async answerCall(contactId: string, offer: string, isVideo: boolean): Promise<MediaStream> {
    try {
      // Check if browser supports getUserMedia
      if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
        throw new Error('Browser tidak mendukung akses media. Gunakan browser modern seperti Chrome atau Firefox.');
      }

      // Request permissions with proper constraints
      const constraints = {
        audio: {
          echoCancellation: true,
          noiseSuppression: true,
          autoGainControl: true
        },
        video: isVideo ? {
          width: { ideal: 1280 },
          height: { ideal: 720 },
          facingMode: 'user'
        } : false
      };

      console.log('Requesting media permissions for answer:', constraints);
      
      // Get local media stream
      this.localStream = await navigator.mediaDevices.getUserMedia(constraints);
      console.log('Media stream obtained:', this.localStream.getTracks().map(t => `${t.kind}: ${t.label}`));

      // Create peer connection
      this.peerConnection = new RTCPeerConnection(this.config);

      // Add local tracks
      this.localStream.getTracks().forEach(track => {
        console.log('Adding track to peer connection:', track.kind, track.label);
        this.peerConnection!.addTrack(track, this.localStream!);
      });

      // Handle ICE candidates
      this.peerConnection.onicecandidate = (event) => {
        if (event.candidate) {
          websocketService.sendCallSignaling({
            type: 'ice_candidate',
            to_id: contactId,
            candidate: JSON.stringify(event.candidate)
          });
        }
      };

      // Handle remote stream
      this.peerConnection.ontrack = (event) => {
        console.log('Received remote track:', event.track.kind);
        if (!this.remoteStream) {
          this.remoteStream = new MediaStream();
        }
        this.remoteStream.addTrack(event.track);
        
        if (this.onRemoteStreamCallback) {
          this.onRemoteStreamCallback(this.remoteStream);
        }
      };

      // Set remote description (offer)
      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription({ type: 'offer', sdp: offer })
      );

      // Create and send answer
      const answer = await this.peerConnection.createAnswer();
      await this.peerConnection.setLocalDescription(answer);

      websocketService.sendCallSignaling({
        type: 'call_answer',
        to_id: contactId,
        sdp: answer.sdp || ''
      });

      return this.localStream;
    } catch (error: any) {
      console.error('Failed to answer call:', error);
      
      // Provide user-friendly error messages
      if (error.name === 'NotAllowedError' || error.name === 'PermissionDeniedError') {
        throw new Error('Izin ditolak. Silakan izinkan akses ke kamera dan mikrofon di pengaturan browser.');
      } else if (error.name === 'NotFoundError' || error.name === 'DevicesNotFoundError') {
        throw new Error('Kamera atau mikrofon tidak ditemukan. Pastikan perangkat terhubung dengan benar.');
      } else if (error.name === 'NotReadableError' || error.name === 'TrackStartError') {
        throw new Error('Tidak dapat mengakses kamera/mikrofon. Mungkin sedang digunakan aplikasi lain.');
      } else if (error.name === 'OverconstrainedError') {
        throw new Error('Kamera tidak mendukung resolusi yang diminta.');
      } else if (error.name === 'SecurityError') {
        throw new Error('Akses media diblokir karena alasan keamanan. Gunakan HTTPS atau localhost.');
      }
      
      throw error;
    }
  }

  async handleAnswer(answer: string) {
    if (!this.peerConnection) {
      console.error('No peer connection');
      return;
    }

    try {
      await this.peerConnection.setRemoteDescription(
        new RTCSessionDescription({ type: 'answer', sdp: answer })
      );
    } catch (error) {
      console.error('Failed to handle answer:', error);
    }
  }

  async handleIceCandidate(candidate: string) {
    if (!this.peerConnection) {
      console.error('No peer connection');
      return;
    }

    try {
      const iceCandidate = JSON.parse(candidate);
      await this.peerConnection.addIceCandidate(new RTCIceCandidate(iceCandidate));
    } catch (error) {
      console.error('Failed to add ICE candidate:', error);
    }
  }

  endCall(contactId: string, notifyPeer: boolean = true) {
    // Send end call signal only if we're initiating the end
    if (notifyPeer) {
      websocketService.sendCallSignaling({
        type: 'call_end',
        to_id: contactId
      });
    }

    this.cleanup();
  }

  private cleanup() {
    // Stop local stream
    if (this.localStream) {
      this.localStream.getTracks().forEach(track => track.stop());
      this.localStream = null;
    }

    // Close peer connection
    if (this.peerConnection) {
      this.peerConnection.close();
      this.peerConnection = null;
    }

    this.remoteStream = null;

    // Call the callback but clear it first to prevent loops
    const callback = this.onCallEndCallback;
    this.onCallEndCallback = null;
    
    if (callback) {
      callback();
    }
  }

  onRemoteStream(callback: (stream: MediaStream) => void) {
    this.onRemoteStreamCallback = callback;
  }

  onCallEnd(callback: () => void) {
    this.onCallEndCallback = callback;
  }

  toggleAudio(enabled: boolean) {
    if (this.localStream) {
      this.localStream.getAudioTracks().forEach(track => {
        track.enabled = enabled;
      });
    }
  }

  toggleVideo(enabled: boolean) {
    if (this.localStream) {
      this.localStream.getVideoTracks().forEach(track => {
        track.enabled = enabled;
      });
    }
  }

  // Check if browser supports media devices
  static isMediaSupported(): boolean {
    return !!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia);
  }

  // Check current permission status
  static async checkPermissions(video: boolean = false): Promise<{camera: string, microphone: string}> {
    const result = {
      camera: 'unknown',
      microphone: 'unknown'
    };

    try {
      if ('permissions' in navigator) {
        const micPermission = await navigator.permissions.query({ name: 'microphone' as PermissionName });
        result.microphone = micPermission.state;

        if (video) {
          const camPermission = await navigator.permissions.query({ name: 'camera' as PermissionName });
          result.camera = camPermission.state;
        }
      }
    } catch (error) {
      console.log('Permission API not supported:', error);
    }

    return result;
  }

  // Get available devices
  static async getDevices(): Promise<{cameras: MediaDeviceInfo[], microphones: MediaDeviceInfo[]}> {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices();
      return {
        cameras: devices.filter(d => d.kind === 'videoinput'),
        microphones: devices.filter(d => d.kind === 'audioinput')
      };
    } catch (error) {
      console.error('Failed to enumerate devices:', error);
      return { cameras: [], microphones: [] };
    }
  }
}

export default new WebRTCService();
