export interface Connection {
  id: string;
  fromNodeId: string;
  toNodeId: string;
  type: 'chronological' | 'geographical' | 'causal';
  strength: number;
}
