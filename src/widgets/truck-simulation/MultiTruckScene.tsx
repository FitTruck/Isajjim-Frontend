import React from 'react';
import type { TruckPlacement } from '../../domain/bin-packing/types';
import { TruckType, TRUCK_DIMENSIONS } from '../../domain/truck/simulation';
import FurnitureModel from './FurnitureModel';
import type { Look } from './furnitureKinds';
import { loadedItems } from './furnitureShapes';
import { truckOffset } from './sceneLayout';
import TruckContainer from './TruckContainer';

interface MultiTruckSceneProps {
  instant: boolean;
  trucks: TruckPlacement[];
  visibleItemIds: Set<string>;
  lookOf: (itemId: string) => Look | undefined;
  highlightedItemIds?: Set<string> | null;
}

export const MultiTruckScene: React.FC<MultiTruckSceneProps> = ({
  trucks,
  instant,
  visibleItemIds,
  lookOf,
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
              const look = lookOf(placement.itemId);
              if (!look) return null;

              const lit = !!highlightedItemIds?.has(placement.itemId);
              return (
                <FurnitureModel
                  key={`${truckIdx}-${placement.itemId}`}
                  look={look}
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
