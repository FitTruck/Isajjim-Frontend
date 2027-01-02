// 실제 업체와 후기가 생길 때까지 예시를 고객에게 보여 주지 않는다.
export const showSamples: boolean = false;

export const sampleNotice = '업체와 후기는 예시 데이터입니다.';

const profile = {
  rating: 4.6,
  reviewCount: 451,
  intro: '꼼꼼한 포장과 정확한 시간 약속을 지키는 이사업체예요. 원룸부터 큰 집 이사까지 도와드려요.',
  info: [
    { label: '활동 지역', value: '서울 전체 · 경기 성남' },
    { label: '이사 규모', value: '소형 이사 · 가정 이사' },
    { label: '보유 트럭', value: '1톤 2대 · 5톤 1대' },
    { label: '가능한 날짜', value: '평일 · 주말' },
  ],
};

export const companies = [
  { name: '한결익스프레스', logo: require('../../../assets/figma/d8fe33d9c64dca80.jpg') },
  { name: '대한포장이사', logo: require('../../../assets/figma/ecb44a9ad217bd48.jpg') },
  { name: '하늘이사', logo: require('../../../assets/figma/6465e1f9db78491b.jpg') },
  { name: '한빛이사서비스', logo: require('../../../assets/figma/3e3192917f218c2f.jpg') },
  { name: '정직한포장이사', logo: require('../../../assets/figma/694425779b29e0bb.jpg') },
  { name: '좋은날이사', logo: require('../../../assets/figma/bd90debe2cf464dc.jpg') },
  { name: '대성트랜스', logo: require('../../../assets/figma/0c51544f8095d77d.jpg') },
  { name: '우리동네익스프레스', logo: require('../../../assets/figma/3841fe5bba45568d.jpg') },
  { name: '빠른손 이사', logo: require('../../../assets/figma/18a9e1cccce1c309.jpg') },
].map(company => ({ ...profile, ...company }));
export type Company = typeof companies[number];

export const reviews = [
  {
    title: '여러 군데 알아볼 필요 없어서 좋았어요',
    text: '이사업체마다 일일이 짐 설명하는 게 번거로웠는데 사진으로 한 번 정리해 놓으니까 편하더라고요. 견적도 비교해 보고 가격이랑 후기 괜찮은 곳으로 선택했어요',
    meta: '이*현님 · 가정 이사 · 1일 전',
  },
  {
    title: '처음 이사하는데 정말 편했어요',
    text: '사진으로 짐을 확인하고 여러 업체를 비교할 수 있어서 좋았어요. 덕분에 처음 하는 이사도 수월하게 준비했어요',
    meta: '김*수님 · 원룸 이사 · 1개월 전',
  },
  {
    title: '짐 상태가 그대로라 안심했어요',
    text: '큰 가구가 많아 걱정했는데 포장부터 배치까지 꼼꼼하게 해 주셨어요. 약속한 시간에 맞춰 와 주신 점도 좋았어요.',
    meta: '박*진님 · 가정 이사 · 2개월 전',
  },
  {
    title: '견적이랑 실제 비용이 같았어요',
    text: '사진으로 받은 견적 그대로 결제했어요. 추가 비용 이야기가 없어서 마음 편하게 이사했어요.',
    meta: '최*우님 · 소형 이사 · 3개월 전',
  },
];
export type Review = typeof reviews[number];
