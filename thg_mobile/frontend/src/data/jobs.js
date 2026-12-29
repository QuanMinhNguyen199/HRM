// Tin tuyển dụng minh họa. Nội dung lấy nguyên văn từ https://thehegeo.com/vi/careers (đọc ngày 10/12/2026)
// vì chưa có PDF tin tuyển dụng nội bộ mẫu. Tên file PDF và ngày đăng là giả lập.
// Cấu trúc { sections: [{ heading, items | text }] } là dữ liệu form đăng tin gửi lên.
// Mọi tin có đủ các mục theo thứ tự của lib/jobSections.js (người dùng chốt 29/12/2026). Phần chung (giới thiệu, điểm cộng,
// quyền lợi, cách ứng tuyển) giống nhau ở các trang tin trên website; tin nào viết riêng thì truyền riêng.

const COMMON = {
  intro: 'TheHeGeo đang xây dựng nền tảng Data, AI, Agent và các sản phẩm chuyển đổi số quy mô lớn cho doanh nghiệp và cơ quan chính phủ.',
  plus: 'Kinh nghiệm AI/LLM, Kubernetes, hệ thống phân tán, GovTech hoặc Enterprise Platform.',
  benefits: 'Mức thu nhập cạnh tranh, thưởng theo hiệu quả, tham gia các dự án AI/Data quy mô lớn, môi trường công nghệ hiện đại.',
  apply: 'Gửi CV và hồ sơ năng lực qua email tuyển dụng của THG hoặc liên hệ 0346 931 848.',
}
const section = (heading, value) => (Array.isArray(value) ? { heading, items: value } : { heading, text: value })
function jobSections(own) {
  const c = { ...COMMON, ...own }
  return [
    section('Giới thiệu', c.intro),
    section('Mô tả công việc', c.duties),
    section('Yêu cầu', c.reqs),
    section('Điểm cộng', c.plus),
    section('Quyền lợi', c.benefits),
    section('Địa điểm làm việc', 'Giảng Võ, Hà Nội'),
    section('Cách ứng tuyển', c.apply),
  ]
}

export const jobs = [
  {
    id: 'ai-engineer',
    title: 'AI Engineer (LLM, Agents & Workflow)',
    code: 'AI',
    department: 'AI & ML Engineering',
    location: 'Giảng Võ, Hà Nội',
    summary: 'Phát triển AI Agents, Copilot, Tool Calling, Workflow và RAG.',
    reviewerId: 'GEO-DEMO-01', // minh họa: Phòng Nhân sự chọn trưởng bộ phận cho ý kiến
    postedDaysAgo: 2,
    sourceFile: 'JD_AI_Engineer.pdf',
    parse: 'text',
    sections: jobSections({
      duties: ['Phát triển AI Agents, Copilot.', 'Tool Calling và Workflow.', 'RAG và Knowledge Services.', 'Guardrails và Audit.'],
      reqs: ['Python hoặc TypeScript', 'LLM APIs', 'RAG', 'Backend Engineering'],
    }),
  },
  {
    id: 'mlops-engineer',
    title: 'MLOps Engineer (AI Platform)',
    code: 'MLOPS',
    department: 'AI & ML Engineering',
    location: 'Giảng Võ, Hà Nội',
    summary: 'Xây dựng và vận hành pipeline training–serving, model serving và giám sát model trên Kubernetes.',
    postedDaysAgo: 2,
    sourceFile: 'JD_MLOps_Engineer.pdf',
    parse: 'text',
    sections: jobSections({
      duties: ['ML Pipeline & Orchestration', 'Model Serving & LLM', 'Data & Feature', 'MLOps tooling & tự động hóa', 'Monitoring & tối ưu', 'Nền tảng & phối hợp'],
      reqs: ['Python', 'ML/LLM Systems', 'Kubernetes', 'Monitoring cho AI'],
    }),
  },
  {
    id: 'devops-platform-engineer',
    title: 'DevOps / Platform Engineer (Kubernetes, Observability & Identity)',
    code: 'DEVOPS',
    department: 'Platform & DevOps',
    location: 'Giảng Võ, Hà Nội',
    summary: 'Vận hành Kubernetes on-premise, CI/CD, GitOps, mạng, bảo mật và giám sát hệ thống.',
    postedDaysAgo: 6,
    sourceFile: 'JD_DevOps_Platform_Engineer.pdf',
    parse: 'text',
    sections: jobSections({
      duties: ['Kubernetes & ảo hóa', 'CI/CD & Container', 'Networking & Edge', 'Security (DevSecOps)', 'Data platform (lợi thế)', 'Tự động hóa & vận hành', 'Xây dựng CI/CD, GitOps, Monitoring, Logging, Tracing', 'Backup, DR, Security Hardening'],
      reqs: ['Kubernetes, Docker, Helm, Helmfile', 'Linux & PostgreSQL', 'CI/CD, GitOps, OIDC/SSO', 'Prometheus, Grafana, OpenTelemetry'],
    }),
  },
  {
    id: 'business-analyst',
    title: 'Business Analyst',
    code: 'BA',
    department: 'Business Analysis',
    location: 'Giảng Võ, Hà Nội',
    summary: 'Kết nối nhu cầu nghiệp vụ với giải pháp công nghệ, từ khảo sát yêu cầu đến nghiệm thu.',
    postedDaysAgo: 9,
    sourceFile: 'JD_Business_Analyst.pdf',
    parse: 'text',
    sections: jobSections({
      duties: ['Khảo sát nhu cầu nghiệp vụ', 'Phân tích quy trình', 'BRD, SRS, user story', 'Phối hợp UX/UI, Data, AI', 'UAT và nghiệm thu', 'Quản lý backlog'],
      reqs: ['Từ 2 năm kinh nghiệm BA', 'BRD, SRS', 'User story, use case', 'BPMN, UML', 'Agile, Scrum', 'API, dữ liệu, phân quyền'],
      intro: 'TheHeGeo đang xây dựng các nền tảng Data, AI, Agent và sản phẩm chuyển đổi số quy mô lớn cho doanh nghiệp và cơ quan chính phủ. Chúng tôi tìm kiếm Business Analyst có khả năng kết nối nhu cầu nghiệp vụ với giải pháp công nghệ, giúp đội ngũ tạo ra sản phẩm đúng mục tiêu, dễ sử dụng và có thể vận hành bền vững trong môi trường Enterprise và GovTech.',
      plus: [
        'Có kinh nghiệm sử dụng Outline (tương đương Confluence) để xây dựng, tổ chức và quản trị tài liệu dự án.',
        'Có kinh nghiệm sử dụng Plane (tương đương Jira) để quản lý backlog, sprint, issue và tiến độ thực hiện.',
        'Từng tham gia dự án Data Platform, AI hoặc LLM, AI Agent, Enterprise Platform, GovTech hoặc chuyển đổi số quy mô lớn.',
        'Có kinh nghiệm với hệ thống tích hợp nhiều dịch vụ, API, workflow, master data, báo cáo hoặc dashboard quản trị.',
        'Hiểu các yêu cầu về bảo mật, dữ liệu cá nhân, phân quyền, lưu vết và tuân thủ trong môi trường doanh nghiệp hoặc cơ quan nhà nước.',
        'Có chứng chỉ hoặc nền tảng về Business Analysis, Product Management, Agile, Scrum, BPMN hoặc UX Research.',
      ],
      benefits: [
        'Mức thu nhập cạnh tranh, được ghi nhận và thưởng theo năng lực và hiệu quả công việc.',
        'Tham gia trực tiếp vào các sản phẩm Data, AI và Agent có quy mô lớn, phục vụ bài toán thực tế của doanh nghiệp và khu vực công.',
        'Làm việc cùng đội ngũ Product, Data, AI và Engineering trong môi trường công nghệ hiện đại, đề cao tính chủ động và hợp tác.',
        'Có cơ hội phát triển theo hướng Senior BA, Product Owner, Product Manager hoặc chuyên gia phân tích giải pháp.',
        'Chế độ phúc lợi và các quyền lợi khác theo chính sách của công ty và quy định pháp luật.',
      ],
      apply: `${COMMON.apply} Tiêu đề hồ sơ: [BA] Họ và tên.`,
    }),
  },
  {
    id: 'data-engineer',
    title: 'Data Engineer / Analytics Engineer',
    code: 'DATA',
    department: 'Data Engineering',
    location: 'Giảng Võ, Hà Nội',
    summary: 'Xây dựng Data Pipeline, Lakehouse, Data Mart và dashboard phân tích.',
    postedDaysAgo: 13,
    sourceFile: 'JD_Data_Engineer.pdf',
    parse: 'text',
    sections: jobSections({
      duties: ['Xây dựng Data Pipeline và Lakehouse', 'Thiết kế Bronze/Silver/Gold', 'Data Mart, Feature Dataset, Data Quality', 'Phân tích dữ liệu và dashboard'],
      reqs: ['SQL, Python', 'Spark, Airflow', 'Data Modeling', 'Data Governance'],
    }),
  },
  {
    id: 'fullstack-engineer',
    title: 'Fullstack Engineer (Backend & Frontend)',
    code: 'FULLSTACK',
    department: 'Software Engineering',
    location: 'Giảng Võ, Hà Nội',
    summary: 'Phát triển Backend APIs, Microservices và Dashboard/Portal, tích hợp AI Services.',
    postedDaysAgo: 13,
    sourceFile: 'JD_Fullstack_Engineer.pdf',
    parse: 'text',
    sections: jobSections({
      duties: ['Backend APIs và Microservices', 'Frontend Dashboard/Portal', 'Realtime với WebSocket/SSE', 'Tích hợp AI Services'],
      reqs: ['Golang hoặc Node.js', 'ReactJS/Next.js', 'Zustand, TanStack Query', 'Tailwind CSS, shadcn/ui'],
    }),
  },
]
