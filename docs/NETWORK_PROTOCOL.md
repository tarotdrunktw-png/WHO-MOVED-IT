# Network protocol — design only
Plan versioned public snapshots and recipient-specific private messages. Client input must be validated by listen host. Separate reliable control events from replaceable physics updates. Transport adapter hides WebRTC. No secret state in public snapshots. No signaling backend or peer protocol implemented yet. Voice permissions and reconnection need explicit testing.

Phase 07: manual non-trickle SDP exchange, one reliable ordered diagnostic DataChannel, JSON v1 text/ping/pong only. No game-state messages. Default ICE servers empty; optional public STUN. No TURN, room discovery, voice or authoritative gameplay yet.

Phase 08: room v1 uses separate wmi-room-v1 reliable channels, per-seat SDP envelope {v,room,seat,description}; guest hello {kind,room,seat,name}; host roster {kind,room,capacity,members}; reject {kind,reason}. No game actions or role secrets. Host validates seat and unique name. Manual removal frees seat. No automatic reconnection.
