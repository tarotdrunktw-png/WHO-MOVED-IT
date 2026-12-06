# Phase 17 Hotfix 03
- Separate unordered, zero-retransmit motion snapshots from reliable room commands.
- Drop congested motion snapshots rather than queueing stale frames.
- Preserve interpolation across bank changes, cache board layout between answer updates.
- All clients must update and create a new room. Real browser FPS must be verified.
