import React from 'react';
import type { TruckPlacement } from '../../binPacking/types';
import { TruckType, TRUCK_DIMENSIONS } from '../../types/simulation';
import FurnitureModel from './FurnitureModel';
import { loadedItems } from './furnitureShapes';
import { baseIdOf, LoadedFurniture, truckOffset } from './sceneLayout';
import TruckContainer from './TruckContainer';

interface MultiTruckSceneProps {
  instant: boolean;
  trucks: TruckPlacement[];
  visibleItemIds: Set<string>;
  loadedFurniture: Map<string, LoadedFurniture>;
  resetKey: number;
  highlightedItemIds?: Set<string> | null;
}

export const MultiTruckScene: React.FC<MultiTruckSceneProps> = ({
  trucks,
  instant,
  visibleItemIds,
  loadedFurniture,
  resetKey,
  highlightedItemIds,
}) => {
  return (
    <group>
      {trucks.map((truck, truckIdx) => {
        const xOffset = truckOffset(trucks, truckIdx);
        const loaded = loadedItems(truck.placements);

        return (
          <group key={truckIdx} position={[xOffset, 0, 0]}>
            <TruckContainer truckType={truck.type as TruckType} />
            {truck.placements.map((placement) => {
              const baseId = baseIdOf(placement.itemId);
              const furniture = loadedFurniture.get(baseId);
              if (!furniture) return null;

              const lit = !!highlightedItemIds?.has(placement.itemId);
              return (
                <FurnitureModel
                  key={`${resetKey}-${truckIdx}-${placement.itemId}`}
                  shape={furniture.shape}
                  color={furniture.color}
                  placement={placement}
                  truckDepthM={TRUCK_DIMENSIONS[truck.type as TruckType].depth}
                  instant={instant}
                  loaded={loaded.has(placement.itemId)}
                  visible={visibleItemIds.has(placement.itemId)}
                  lit={lit}
                  dimmed={!!highlightedItemIds && !lit}
                />
              );
            })}
          </group>
        );
      })}
    </group>
  );
};
