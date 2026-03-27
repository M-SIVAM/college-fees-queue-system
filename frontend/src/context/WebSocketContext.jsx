import { createContext, useContext, useEffect, useState, useCallback } from 'react';

const WebSocketContext = createContext(null);

export const useWebSocket = () => useContext(WebSocketContext);

export const WebSocketProvider = ({ children, userType, userId }) => {
  const [socket, setSocket] = useState(null);
  const [isConnected, setIsConnected] = useState(false);
  const [queueData, setQueueData] = useState(null);
  const [notifications, setNotifications] = useState([]);
  const [preTurnAlert, setPreTurnAlert] = useState(null);
  const [tokenCalled, setTokenCalled] = useState(null);
  const [readyCheck, setReadyCheck] = useState(null);

  const connect = useCallback(() => {
    if (!userType || !userId) return;

    const ws = new WebSocket(`ws://localhost:8000/ws/${userType}/${userId}`);

    ws.onopen = () => {
      console.log('WebSocket connected');
      setIsConnected(true);
    };

    ws.onmessage = (event) => {
      const message = JSON.parse(event.data);
      
      switch (message.type) {
        case 'initial_status':
        case 'queue_update':
          setQueueData(message.data);
          break;
        case 'notification':
          // Check if it's a ready_check notification
          if (message.data.type === 'ready_check') {
            setReadyCheck(message.data);
          } else {
            setNotifications(prev => [message.data, ...prev]);
          }
          break;
        case 'ready_check':
          setReadyCheck(message.data);
          break;
        case 'pre_turn_notification':
          setPreTurnAlert(message.data);
          break;
        case 'token_called':
          setTokenCalled(message.data);
          break;
        case 'pong':
          // Keep-alive response
          break;
        default:
          console.log('Unknown message type:', message.type);
      }
    };

    ws.onclose = () => {
      console.log('WebSocket disconnected');
      setIsConnected(false);
      // Reconnect after 3 seconds
      setTimeout(() => connect(), 3000);
    };

    ws.onerror = (error) => {
      console.error('WebSocket error:', error);
    };

    setSocket(ws);

    // Keep-alive ping every 30 seconds
    const pingInterval = setInterval(() => {
      if (ws.readyState === WebSocket.OPEN) {
        ws.send('ping');
      }
    }, 30000);

    return () => {
      clearInterval(pingInterval);
      ws.close();
    };
  }, [userType, userId]);

  useEffect(() => {
    const cleanup = connect();
    return () => {
      if (cleanup) cleanup();
      if (socket) socket.close();
    };
  }, [connect]);

  const clearPreTurnAlert = () => setPreTurnAlert(null);
  const clearTokenCalled = () => setTokenCalled(null);
  const clearReadyCheck = () => setReadyCheck(null);
  const clearNotification = (index = null) => {
    if (index !== null) {
      setNotifications(prev => prev.filter((_, i) => i !== index));
    } else {
      // Clear latest notification
      setNotifications(prev => prev.slice(1));
    }
  };

  // Derive notification from notifications array for backward compatibility
  const latestNotification = notifications.length > 0 ? notifications[0] : null;

  return (
    <WebSocketContext.Provider value={{
      isConnected,
      queueData,
      queueUpdate: queueData,
      notifications,
      notification: latestNotification,
      preTurnAlert,
      tokenCalled,
      readyCheck,
      clearPreTurnAlert,
      clearTokenCalled,
      clearReadyCheck,
      clearNotification
    }}>
      {children}
    </WebSocketContext.Provider>
  );
};

export default WebSocketContext;
