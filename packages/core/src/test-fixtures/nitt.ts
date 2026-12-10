// Rows from the NIT Trichy MCA pack (seed/nitt_mca_courses.csv and friends), as the rules see
// them. Test data only.
import type { CourseRecord, ElectiveSlotRecord, TermRecord } from '../academics/types.ts';

function course(
  code: string,
  name: string,
  shortName: string | null,
  type: CourseRecord['type'],
  semesterNumber: number | null,
  lectureHours: number | null,
  credits: number | null,
  electiveGroup: string | null = null,
): CourseRecord {
  return {
    id: `course-${code}`,
    code,
    name,
    shortName,
    type,
    semesterNumber,
    lectureHours,
    credits,
    electiveGroup,
  };
}

export const courses: CourseRecord[] = [
  course('CA711', 'Problem Solving and Programming', 'Python', 'theory', 1, 40, 3),
  course('CA713', 'Mathematical Foundations of Computer Applications', 'Maths', 'theory', 1, 40, 4),
  course('CA715', 'Digital Logic and Computer Organization', 'DLCO', 'theory', 1, 40, 3),
  course('CA717', 'Data Structures and Applications', 'DSA', 'theory', 1, 40, 3),
  course('CA719', 'Operating Systems', 'OS', 'theory', 1, 40, 4),
  course('CA701', 'Problem Solving Lab using Python', 'Python Lab', 'lab', 1, null, 2),
  course('CA703', 'Data Structures Lab using C', 'DS Lab', 'lab', 1, null, 2),
  course('CA721', 'Machine Learning Techniques', 'ML', 'theory', 3, 40, 3),
  course('CA725', 'Software Engineering', 'SE', 'theory', 3, null, 4),
  course('CA705', 'Machine Learning Lab', 'ML Lab', 'lab', 3, null, 2),
  course('CA731', 'Cyber Security', 'Cyber Sec', 'theory', 5, 40, 3),
  course('CA70A', 'Cyber Security Lab', 'Cyber Lab', 'lab', 5, null, 2),
  course('CA749', 'Project Work Phase I', 'Project I', 'other', 5, null, 2),
  course('CA7A1', 'Data Science', 'Data Sci', 'elective', null, 45, 3, 'A'),
  course('CA7A2', 'Social Network Analysis', 'SNA', 'elective', null, 45, 3, 'A'),
  course('CA7A3', 'Advanced Database Technology', 'ADT', 'elective', null, 45, 3, 'A'),
  course('CA7A4', 'Data Mining and Warehousing', 'DMW', 'elective', null, 45, 3, 'A'),
  course('CA7A5', 'Resource Management Techniques', 'RMT', 'elective', null, 45, 3, 'A'),
  course('CA7A6', 'Image Processing', 'Image Proc', 'elective', null, 45, 3, 'A'),
  course('CA7C4', 'Natural Language Processing', 'NLP', 'elective', null, 45, 3, 'C'),
  course('CA7C5', 'DevOps', 'DevOps', 'elective', null, 45, 4, 'C'),
  course('CA7D3', 'Internet of Things', 'IoT', 'elective', null, 45, 4, 'D'),
  course('CA7D7', 'Computer Vision', 'CV', 'elective', null, 45, 3, 'D'),
];

export const electiveSlots: ElectiveSlotRecord[] = [
  { id: 'slot-V', semesterNumber: 5, name: 'Elective-V', electiveGroup: 'D', credits: 3 },
  { id: 'slot-I', semesterNumber: 3, name: 'Elective-I', electiveGroup: 'A', credits: 3 },
  { id: 'slot-IV', semesterNumber: 5, name: 'Elective-IV', electiveGroup: 'C', credits: 3 },
];

export const terms: TermRecord[] = [
  {
    id: 'term-2027-01-2',
    programmeId: 'prog-mca',
    session: '2027-01',
    semesterNumber: 2,
    startsOn: '2027-01-04',
    endsOn: '2027-05-14',
    status: 'published',
  },
  {
    id: 'term-2026-07-1',
    programmeId: 'prog-mca',
    session: '2026-07',
    semesterNumber: 1,
    startsOn: '2026-08-13',
    endsOn: '2026-12-17',
    status: 'published',
  },
];
