/**
 * Default guided questions shown immediately (no AI latency).
 * AI-generated questions replace these if they arrive in time.
 */

export interface DefaultOption {
  id: string;
  label: string;
  labelEn: string;
  value: string;
}

export interface DefaultQuestion {
  id: string;
  question: string;
  questionEn: string;
  category: 'education' | 'career' | 'lifestyle' | 'location';
  options: DefaultOption[];
}

export function getDefaultQuestions(birthYear: number, locale: string): DefaultQuestion[] {
  const isPost90s = birthYear >= 1990;
  const isPost85s  = birthYear >= 1985;

  return [
    {
      id: 'q_edu',
      question: '你完成了什么学历？',
      questionEn: 'What is your highest education level?',
      category: 'education',
      options: [
        { id: 'edu_1', label: '高中/中专', labelEn: 'High school', value: 'high_school' },
        { id: 'edu_2', label: '大专', labelEn: 'Associate degree', value: 'associate' },
        { id: 'edu_3', label: '本科', labelEn: "Bachelor's", value: 'bachelor' },
        { id: 'edu_4', label: '硕士及以上', labelEn: "Master's or above", value: 'master_plus' },
        { id: 'edu_5', label: '不想回答', labelEn: 'Prefer not to say', value: 'skip' },
      ],
    },
    {
      id: 'q_career_city',
      question: '你主要在哪类城市工作生活？',
      questionEn: 'What type of city do you mainly live/work in?',
      category: 'location',
      options: [
        { id: 'cc_1', label: '一线城市（北上广深）', labelEn: 'Tier-1 city (BJ/SH/GZ/SZ)', value: 'tier1' },
        { id: 'cc_2', label: '新一线城市', labelEn: 'New tier-1 city', value: 'new_tier1' },
        { id: 'cc_3', label: '二三线城市', labelEn: 'Tier 2-3 city', value: 'tier23' },
        { id: 'cc_4', label: '家乡小城/县城', labelEn: 'Hometown / small town', value: 'hometown' },
        { id: 'cc_5', label: '曾在海外', labelEn: 'Have lived abroad', value: 'abroad' },
      ],
    },
    {
      id: 'q_milestone',
      question: '以下哪些已经发生在你身上？',
      questionEn: 'Which of these have happened to you?',
      category: 'lifestyle',
      options: [
        { id: 'ms_1', label: '已婚', labelEn: 'Married', value: 'married' },
        { id: 'ms_2', label: '有孩子', labelEn: 'Have children', value: 'has_children' },
        { id: 'ms_3', label: '买了房', labelEn: 'Own a home', value: 'owns_home' },
        { id: 'ms_4', label: '创过业', labelEn: 'Started a business', value: 'entrepreneur' },
        { id: 'ms_5', label: '都还没有', labelEn: 'None of the above yet', value: 'none' },
      ],
    },
    {
      id: 'q_work_style',
      question: '你目前的工作状态是？',
      questionEn: 'What is your current work situation?',
      category: 'career',
      options: [
        { id: 'ws_1', label: '企业打工人', labelEn: 'Corporate employee', value: 'employee' },
        { id: 'ws_2', label: '自由职业/创业', labelEn: 'Freelance / entrepreneur', value: 'freelance' },
        { id: 'ws_3', label: '体制内（公务员/国企）', labelEn: 'Public sector / SOE', value: 'public' },
        { id: 'ws_4', label: '学生', labelEn: 'Student', value: 'student' },
        { id: 'ws_5', label: '其他', labelEn: 'Other', value: 'other' },
      ],
    },
    {
      id: 'q_life_feel',
      question: isPost90s
        ? '作为90后，你觉得自己的人生节奏是？'
        : isPost85s
          ? '作为85后，你的人生步调是？'
          : '你觉得自己的人生节奏是？',
      questionEn: 'How would you describe your life pace?',
      category: 'lifestyle',
      options: [
        { id: 'lf_1', label: '超前，比同龄人快', labelEn: 'Ahead of peers', value: 'ahead' },
        { id: 'lf_2', label: '差不多，随大流', labelEn: 'About average', value: 'average' },
        { id: 'lf_3', label: '慢一些，自己节奏', labelEn: 'Slower, own pace', value: 'slower' },
        { id: 'lf_4', label: '完全不按套路', labelEn: 'Non-traditional path', value: 'nontraditional' },
      ],
    },
  ];
}
