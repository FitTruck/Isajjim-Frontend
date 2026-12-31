import React from 'react';
import type { TruckPlacement } from '../../binPacking/types';
import { TruckType, TRUCK_DIMENSIONS } from '../../types/simulation';
import FurnitureModel from './FurnitureModel';
import type { FurnitureKind } from './furnitureKinds';
import { loadedItems } from './furnitureShapes';
import { baseIdOf, truckOffset } from './sceneLayout';
import TruckContainer from './TruckContainer';

interface MultiTruckSceneProps {
  instant: boolean;
  trucks: TruckPlacement[];
  visibleItemIds: Set<string>;
  kinds: Map<string, FurnitureKind>;
  highlightedItemIds?: Set<string> | null;
}

export const MultiTruckScene: React.FC<MultiTruckSceneProps> = ({
  trucks,
  instant,
  visibleItemIds,
  kinds,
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
              const kind = kinds.get(baseIdOf(placement.itemId));
              if (!kind) return null;

              const lit = !!highlightedItemIds?.has(placement.itemId);
              return (
                <FurnitureModel
                  key={`${truckIdx}-${placement.itemId}`}
                  kind={kind}
                  placement={placement}
                  truckDepthM={TRUCK_DIMENSIONS[truck.type as TruckType].depth}
                  instant={instant}
                  loaded={loaded.has(placement.itemId)}
                  visible={visibleItemIds.has(placement.itemId)}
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
