export interface ClothingAmount {
  model: string;
  dan5: number;
  post5?: number;
}

export interface Observation {
  imageId: number;
  detectedLabel?: string;
  centerX?: number;
  centerY?: number;
  bboxXyxy?: [number, number, number, number];
  confidence?: number;
  width?: number;
  depth?: number;
  height?: number;
  measurementStatus: 'MEASURED' | 'UNMEASURED' | 'ESTIMATED';
  matchMethod?: 'ORIGINAL' | 'OVERLAP' | 'DUPLICATE';
  clothing?: ClothingAmount;
}

export interface FurnitureEvidence {
  objectId?: string;
  observations: Observation[];
}
