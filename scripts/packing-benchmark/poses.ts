import type { Entry } from '../../src/components/ResultPage/inventory';
import { type Sample, wholeBed } from './samples';

function furniture(label: string, width: number, depth: number, height: number) {
  // 최저비용은 침대를 나누지 않을 때를 기준으로 구했다.
  return { furnitureId: label, label, width, depth, height, quantity: 1, ...wholeBed(label) };
}

function sample(cargo: Entry[], quantity: number): Sample {
  const box = { furnitureId: 'box', label: 'box', type: 'box', quantity };
  return { entries: quantity ? [...cargo, box] : cargo, optimum: 100 + quantity };
}

export function poseSamples(): Record<string, Sample[]> {
  const tiltOnly: Sample[] = [];
  const stackOnly: Sample[] = [];
  const tiltAndStack: Sample[] = [];

  // 1톤 유효 바닥은 1680×2780mm다. 침대 옆은 최대 360mm라 작은 박스(최소 380mm)도 못 놓는다.
  // 침대 위에는 큰 박스(550×400×350mm) 두 개를 나란히 놓아도 상부 한도 22kg을 지킨다.
  for (const width of [1320, 1340, 1360, 1380, 1400]) {
    for (const depth of [1900, 1920, 1940, 1960, 1980]) {
      const bed = furniture('BED', width, depth, 450);

      // 침대 앞뒤로 남는 깊이 800~880mm에는 끝면으로 세운 가구와 바닥에만 놓는 안락의자가 나란히 들어간다.
      // 박스까지 바닥에 놓으려면 세 짐이 깊이 방향으로 서로 겹쳐 폭 900+550+380mm가 필요하다.
      const chair = furniture('ARMCHAIR', 550, 575, 950);
      for (const item of [furniture('SOFA', 1550, 900, 800), furniture('DINING_TABLE', 1550, 900, 750)]) {
        const cargo = [bed, item, chair];
        tiltOnly.push(sample(cargo, 0));
        tiltAndStack.push(sample(cargo, 2));
      }

      // 두 가구를 놓고 나면 앞뒤로 최대 280mm가 남는다. 옆에는 긴 변으로 세운 매트리스만 들어간다.
      const mattress = furniture('MATTRESS', 2025, 1400, 275);
      for (const item of [furniture('DRESSER', 1400, 600, 1000), furniture('PIANO', 1400, 600, 1200)]) {
        const cargo = [bed, { ...item, maxTopLoadG: 0 }];
        stackOnly.push(sample(cargo, 1), sample(cargo, 2));
        tiltOnly.push(sample([...cargo, mattress], 0));
        tiltAndStack.push(sample([...cargo, mattress], 2));
      }
    }
  }
  return { tiltOnly, stackOnly, tiltAndStack };
}
