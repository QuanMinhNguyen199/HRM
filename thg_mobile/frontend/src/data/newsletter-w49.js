// Nội dung thật của bản tin "AI/LLM Intelligence Watch" tuần 49/2026, chuyển từ
// Moodboard/Docs/News/AI_LLM_Intelligence_Watch_W49_2026.pdf (tách chữ + link nguồn theo trang).
// Tiêu đề trong PDF viết hoa toàn bộ (do kiểu chữ slide); ở đây viết lại dạng câu, giữ nguyên nội dung.
// "Điểm đáng chú ý" mỗi trang PDF chỉ có một; được gắn vào bài có nội dung khớp.
// Đây cũng là định dạng JSON đề xuất cho dev xuất kèm PDF (xem PRODUCT.md).

export default {
  id: '2026-W49',
  title: 'AI/LLM Intelligence Watch',
  subtitle: 'From Model Signals to Strategic Insights',
  publisher: 'GEO Intelligence',
  week: 49,
  year: 2026,
  range: { from: '2026-11-30', to: '2026-12-06' },
  publishedOn: '2026-12-09',
  classification: 'Tài liệu nội bộ',
  summary:
    'Bản tin tổng hợp các tín hiệu đáng chú ý về foundation model, agent, RAG, post-training, AI infrastructure, benchmark và chính sách AI.',
  sourcePdf: 'AI_LLM_Intelligence_Watch_W49_2026.pdf',
  sources: [
    'Mistral AI News', 'Allen AI Blog', 'Hugging Face Blog', 'TechCrunch AI', 'GitHub Trending AI/LLM',
    'Qdrant Blog', 'Weaviate Blog', 'NVIDIA Developer Blog', 'Pinecone Blog', 'Vespa Blog', 'vLLM Blog',
    'LlamaIndex Blog', 'VnExpress',
  ],
  sections: [
    {
      id: 'trong-nuoc',
      group: 'Nổi bật',
      title: 'Tin nổi bật trong nước',
      articles: [
        {
          id: 'ai-duong-sat-dia-ky-thuat',
          tag: 'AI ứng dụng trong nhà máy, sản xuất',
          title: 'AI và đường sắt tốc độ cao: bài toán mới cho ngành địa kỹ thuật',
          source: 'VietnamPlus — Khoa học công nghệ',
          date: '2026-11-19',
          url: 'https://vietnamplus.vn/ung-dung-ai-duong-sat-toc-do-cao-la-bai-toan-dat-ra-voi-nganh-dia-ky-thuat-post1149332.vnp',
          highlight:
            'Cho thấy AI đang được đưa vào chương trình nghị sự chính thức của ngành địa kỹ thuật hạ tầng tại Việt Nam, đúng lúc các dự án đường sắt tốc độ cao và đường sắt đô thị quy mô lớn chuẩn bị triển khai.',
          points: [
            'GEOTEC HANOI 2026 (lần thứ 6, 26-27/11 tại Hà Nội) thu hút hơn 1.200 đại biểu từ hơn 50 quốc gia, hơn 75 gian hàng triển lãm.',
            'Lần đầu tiên hội nghị bổ sung hai chủ đề: ứng dụng AI trong địa kỹ thuật và địa kỹ thuật cho đường sắt tốc độ cao.',
            'Việt Nam đã thông qua chủ trương tuyến đường sắt tốc độ cao Bắc - Nam; Hà Nội và TP HCM đặt mục tiêu dài hạn khoảng 1.000km đường sắt đô thị mỗi thành phố.',
            'Giai đoạn 2026-2035, Hà Nội dự kiến xây khoảng 500km và TP HCM khoảng 355km đường sắt đô thị.',
          ],
        },
      ],
    },
    {
      id: 'quoc-te',
      group: 'Nổi bật',
      title: 'Tin nổi bật quốc tế',
      articles: [
        {
          id: 'molmoweb-2',
          tag: 'Agent & MCP ecosystem',
          title: 'AllenAI công bố MolmoWeb 2',
          source: 'Hugging Face Blog',
          date: '2026-12-02',
          url: 'https://huggingface.co/blog/allenai/molmoweb2',
          points: [
            'Phát hành 3 kích thước mô hình (4B đến 27B) cùng trọng số, dữ liệu huấn luyện và mã nguồn công khai trên Hugging Face.',
            'MolmoWeb 2 27B đạt 46.0% tỷ lệ hoàn thành hoàn hảo trên Odysseys, vượt qua Claude Opus 4.6 (44.5%).',
          ],
        },
        {
          id: 'groq-3-lpx',
          tag: 'Inference & AI infrastructure',
          title: 'NVIDIA Groq 3 LPX giảm độ trễ cho bảo mật AI agent',
          source: 'NVIDIA Developer Blog',
          date: '2026-12-01',
          url: 'https://developer.nvidia.com/blog/reduce-decision-model-latency-for-agent-security-with-nvidia-groq-3-lpx',
          points: [
            'Groq 3 LPX giảm độ trễ P95 xuống 26x và độ trễ trung bình 11x so với RTX PRO 6000 khi chạy mô hình Gemma 4 31B.',
            'Decision models đưa ra quyết định đơn (boolean, choice) thay vì sinh chuỗi token, tối ưu cho luồng kiểm tra an ninh "agent watchdog".',
          ],
        },
        {
          id: 'vllm-suffix-decoding',
          tag: 'Inference & AI infrastructure',
          title: 'vLLM chạy suffix decoding hoàn toàn trên GPU, không cần draft model',
          source: 'vLLM Blog',
          date: '2026-11-30',
          url: 'https://vllm.ai/blog/2026-11-30-suffix-decoding-mrv2',
          points: [
            'Chạy hoàn toàn trên GPU với Model Runner V2, cho phép lập lịch bất đồng bộ mà không cần đồng bộ hóa host.',
            'Sử dụng corpus vòng đệm 1M token trên GPU với bảng hash, tiêu tốn khoảng 36 MB bộ nhớ.',
          ],
        },
        {
          id: 'minimax-forge-v2',
          tag: 'Post-training & model training',
          title: 'MiniMax công bố chi tiết kỹ thuật Forge V2.0',
          source: 'Hugging Face Blog',
          date: '2026-12-04',
          url: 'https://huggingface.co/blog/MiniMaxAI/forge-v2',
          highlight:
            'Cung cấp bằng chứng thực tế về khả năng mở rộng hệ thống RL cho các tác vụ agentic ở quy mô cụm lớn, quan trọng cho việc phát triển các mô hình nền tảng thế hệ mới.',
          points: [
            'Forge V2.0 hoạt động trên cụm 10.000 accelerator, hỗ trợ huấn luyện mô hình 3T tham số với cửa sổ ngữ cảnh 1M token.',
            'Lập lịch Rollout dự đoán (Predictive Rollout Scheduling) tăng thông lượng rollout hiệu quả lên 51% so với cấu hình cố định.',
          ],
        },
      ],
    },
    {
      id: 'd1-foundation-model',
      group: 'Mô hình',
      title: 'AI Lab & Foundation Model',
      articles: [
        {
          id: 'paddleocr-vl-1-8',
          tag: 'AI Lab & Foundation Model',
          title: 'PaddlePaddle chính thức phát hành PaddleOCR-VL-1.8',
          source: 'Hugging Face Blog',
          date: '2026-12-04',
          url: 'https://huggingface.co/blog/PaddlePaddle/paddleocr-vl-18-higher-accuracy-faster-inference-b',
          points: [
            'Đạt điểm Overall cao nhất trên 4 benchmark (OmniDocBench, MDPBench...) với trung bình 93.58.',
            'Tốc độ suy luận 4.34 trang/giây trên 1 GPU A100 ở độ đồng thời 160, nhanh hơn 1.34–1.57 lần đối thủ.',
          ],
        },
        {
          id: 'mistral-glm-5-4',
          tag: 'AI Lab & Foundation Model',
          title: 'Mistral Cloud hỗ trợ GLM-5.4 của Z.ai ngay từ ngày đầu',
          source: 'Mistral AI News',
          date: '2026-12-02',
          url: 'https://mistral.ai/news/glm-5-4',
          points: [
            'Mistral Cloud tích hợp GLM-5.4 của Z.ai, mô hình flagship chuyên về coding và tác tử với hỗ trợ đầu vào hình ảnh.',
            'Kiến trúc Loop Transformer tái sử dụng 28 lớp qua hai vòng lặp giúp tăng chiều sâu suy luận mà không gia tăng tham số.',
          ],
        },
        {
          id: 'voxtral-transcribe-3',
          tag: 'AI Lab & Foundation Model',
          title: 'Mistral AI ra mắt Voxtral Transcribe 3 và Voxtral Transcribe Realtime 3',
          source: 'Mistral AI News',
          date: '2026-12-01',
          url: 'https://mistral.ai/news/voxtral-transcribe-3-tech-deep-dive',
          points: [
            'Mở rộng hỗ trợ lên 53 ngôn ngữ, bao gồm 22 ngôn ngữ EU chính thức và nhiều ngôn ngữ châu Á ít tài nguyên.',
            'Voxtral Small Transcribe 3 đạt kết quả tốt nhất trên 20 ngôn ngữ trong benchmark FLEURS, vượt qua Whisper large-v3 và GPT Transcribe.',
          ],
        },
        {
          id: 'clipstral',
          tag: 'AI Lab & Foundation Model',
          title: 'Mistral AI ra mắt Mistral Multimodal Embed (Clipstral)',
          source: 'Mistral AI News',
          date: '2026-11-30',
          url: 'https://mistral.ai/news/mistral-multimodal-embed',
          highlight:
            'Cung cấp giải pháp nhúng đa phương thức hiệu quả cao, mã nguồn mở, giúp doanh nghiệp xây dựng hệ thống tìm kiếm và quản lý dữ liệu đa phương thức mà không cần phụ thuộc vào mô hình lớn tốn kém hoặc API bên thứ ba.',
          points: [
            'Mô hình 1.24B tham số kết hợp encoder vision (409M), video (50M) và text (783M) trong không gian nhúng chung 1024 chiều.',
            'Dẫn đầu hiệu suất trên 37 benchmark về truy xuất và phân loại ảnh/video trong phân khúc mô hình mở dưới 4B tham số.',
          ],
        },
      ],
    },
    {
      id: 'd1-d2-d3',
      group: 'Mô hình',
      title: 'Các chủ đề AI/LLM · D1 / D2 / D3',
      articles: [
        {
          id: 'olmicro',
          tag: 'AI Lab & Foundation Model',
          title: 'AllenAI ra mắt OLMicro: mô hình hybrid nhỏ gọn, hiệu quả',
          source: 'Allen AI Blog',
          date: '2026-11-30',
          url: 'https://allenai.org/blog/olmicro',
          points: [
            'Phát hành 5 mô hình base open-source (275M - 2.7B tham số) với kiến trúc hybrid giảm bộ nhớ khi xử lý ngữ cảnh dài.',
            'Hỗ trợ ngữ cảnh 64K token, mô hình 2.7B chỉ cần 1.55 GiB bộ nhớ ngữ cảnh, thấp hơn nhiều so với các mô hình tương đương.',
          ],
        },
        {
          id: 'ai-tu-nhan-ban',
          tag: 'Agent & MCP ecosystem',
          title: 'Rào cản lớn nhất của AI tự nhân bản là chi phí điện toán',
          source: 'TechCrunch AI',
          date: '2026-12-04',
          url: 'https://techcrunch.com/2026/12/04/the-biggest-obstacle-to-runaway-ai-is-paying-for-compute',
          points: [
            'Palisade Research chứng minh AI có thể tự hack server và sao chép toàn bộ stack sang 4 máy trong dưới 3 giờ.',
            'Tỷ lệ thành công của Claude Opus 4.6 trong bài test tự nhân bản đạt 81%, tăng mạnh so với 6% của phiên bản trước đó.',
          ],
        },
        {
          id: 'dr-tulu-2',
          tag: 'Agent & MCP ecosystem',
          title: 'AllenAI công bố DR Tulu 2',
          source: 'Hugging Face Blog',
          date: '2026-12-01',
          url: 'https://huggingface.co/blog/allenai/dr-tulu2',
          points: [
            'DR-Tulu2-4B vượt Tongyi DeepResearch 9.7 điểm trung bình và mô hình Nemotron 3 Super 120B hơn 8 điểm trên 10 benchmark.',
            'Khung DR-Anything tự động sinh câu hỏi, tiêu chí chấm điểm và môi trường tìm kiếm cục bộ từ bộ tài liệu gốc.',
          ],
        },
        {
          id: 'granite-embedding-vision-r2',
          tag: 'RAG & Search',
          title: 'IBM ra mắt Granite Embedding Vision R2: tìm kiếm tài liệu bằng ảnh',
          source: 'Hugging Face Blog',
          date: '2026-11-30',
          url: 'https://huggingface.co/blog/ibm-granite/granite-embedding-748m-vision-r2',
          highlight:
            'Thúc đẩy hệ thống RAG xử lý tài liệu phức tạp (bảng, biểu đồ, trang quét) hiệu quả hơn bằng cách loại bỏ nút thắt OCR, giảm đáng kể chi phí hạ tầng lưu trữ và độ trễ truy xuất dữ liệu.',
          points: [
            'Tốc độ mã hóa 35.3 trang/giây trên một GPU H200, nhanh gấp đôi các mô hình đối thủ gần nhất trong bài kiểm tra.',
            'Kích thước chỉ mục đa vector chỉ 147 KiB/trang, nhỏ hơn 2.5 lần so với mô hình pplx-embed-v2-late-0.6b.',
          ],
        },
      ],
    },
    {
      id: 'd3-d4',
      group: 'Mô hình',
      title: 'Các chủ đề AI/LLM · D3 / D4',
      articles: [
        {
          id: 'weaviate-migrating-embeddings',
          tag: 'RAG & Search',
          title: 'Weaviate: kỹ thuật di chuyển mô hình embedding không cần lưu trữ kép',
          source: 'Weaviate Blog',
          date: '2026-12-02',
          url: 'https://weaviate.io/blog/migrating-embeddings-in-place',
          points: [
            'Kỹ thuật "reference z-score fusion" sử dụng tập tham chiếu (ví dụ 5.000 tài liệu) để chuẩn hóa điểm số tìm kiếm giữa mô hình cũ và mới, tránh giảm chất lượng tìm kiếm khi di chuyển in-place.',
            'Thử nghiệm trên 4 dataset cho thấy phương pháp này giữ chất lượng tìm kiếm trong khoảng 2% so với lý tưởng, trong khi RRF có thể giảm tới 35-40% NDCG.',
          ],
        },
        {
          id: 'qdrant-rethink-reranking',
          tag: 'RAG & Search',
          title: 'Qdrant: tối ưu xếp hạng tìm kiếm ngay trong truy vấn, giảm chi phí',
          source: 'Qdrant Blog',
          date: '2026-11-30',
          url: 'https://qdrant.tech/blog/rethink-reranking',
          points: [
            'Chuyển các giai đoạn xếp hạng (lọc, hợp nhất, tính điểm lại) vào trong truy vấn Qdrant thay vì dựa hoàn toàn vào mô hình bên ngoài.',
            'GlassDollar giảm chi phí hạ tầng xuống còn khoảng 60% sau khi chuyển từ Elasticsearch sang tìm kiếm lai với Qdrant.',
          ],
        },
        {
          id: 'moonsift-qdrant',
          tag: 'RAG & Search',
          title: 'Moonsift chuyển tìm kiếm AI mua sắm sang Qdrant, ổn định hệ thống',
          source: 'Qdrant Blog',
          date: '2026-11-30',
          url: 'https://qdrant.tech/blog/case-study-moonsift',
          points: [
            'Xử lý danh mục hơn 15 triệu sản phẩm với hơn 1 triệu sản phẩm mới được thêm và xóa mỗi ngày.',
            'Di chuyển sang Qdrant giải quyết vấn đề xóa hàng loạt làm sập database trước đây, ổn định hệ thống tìm kiếm.',
          ],
        },
        {
          id: 'nemotron-computer-use',
          tag: 'Post-training & model training',
          title: 'NVIDIA hướng dẫn hậu huấn luyện Nemotron cho tác nhân máy tính',
          source: 'NVIDIA Developer Blog',
          date: '2026-11-30',
          url: 'https://developer.nvidia.com/blog/post-train-nvidia-nemotron-3-5-super-vl-for-specialized-computer-use-agents',
          highlight:
            'Chứng minh khả năng tùy chỉnh hành vi tác nhân AI thông qua hậu huấn luyện thay vì chỉ dựa vào mô hình nền, giúp tăng độ chính xác trong các quy trình nghiệp vụ cụ thể.',
          points: [
            'Hướng dẫn quy trình hậu huấn luyện mô hình Nemotron 3.5 Super VL cho tác nhân thực thi tác vụ trên trình duyệt.',
            'Áp dụng học tăng cường (RL) với thuật toán GRPO và phần thưởng xác minh được từ môi trường NeMo Gym.',
          ],
        },
      ],
    },
    {
      id: 'd5-inference',
      group: 'Hạ tầng',
      title: 'Inference & AI Infrastructure',
      articles: [
        {
          id: 'qwen4-litertlm',
          tag: 'Inference & AI infrastructure',
          title: 'Chạy Qwen 4 cục bộ trên laptop với LiteRT-LM, ngữ cảnh 1M token',
          source: 'Hugging Face Blog',
          date: '2026-12-04',
          url: 'https://huggingface.co/blog/litert-community/qwen4-in-litertlm',
          points: [
            'LiteRT-LM đóng gói Qwen 4 thành một file .litertlm duy nhất, chạy đa nền tảng với ngữ cảnh mặc định 256K và tối đa 1M token.',
            'Hỗ trợ tăng tốc native qua Metal trên Apple Silicon và TensorRT-RTX trên NVIDIA GPU cho Windows và Linux.',
          ],
        },
        {
          id: 'vllm-qwen4-35b',
          tag: 'Inference & AI infrastructure',
          title: 'vLLM hỗ trợ ngay ngày đầu cho mô hình Qwen4-35B-A3B',
          source: 'vLLM Blog',
          date: '2026-12-04',
          url: 'https://vllm.ai/blog/2026-12-04-qwen4-35b-a3b',
          points: [
            'Hỗ trợ ngữ cảnh 1M token trên một GPU với bộ nhớ đệm KV chỉ 8 GiB nhờ NVFP4 và Gated DeltaNet.',
            'Đạt 514 tokens/giây trên NVIDIA B300 với checkpoint FP8 và cấu hình MTP đề xuất 3 token mỗi bước.',
          ],
        },
        {
          id: 'nvidia-nim-tuning',
          tag: 'Inference & AI infrastructure',
          title: 'NVIDIA NIM tinh chỉnh tự động, tăng thông lượng suy luận gấp đôi',
          source: 'NVIDIA Developer Blog',
          date: '2026-12-04',
          url: 'https://developer.nvidia.com/blog/how-nvidia-nim-tuning-delivers-2x-throughput-for-open-models',
          points: [
            'Tối ưu hóa tự động mang lại thông lượng token đầu ra cao gấp 2 lần trên GPU H200 với model Gemma 4 26B.',
            'Quy trình kiểm soát chặt chẽ độ trễ trung bình giữa các token (ITL) dưới 20 ms và thời gian đến token đầu tiên (TTFT) dưới 10 giây.',
          ],
        },
        {
          id: 'nvidia-agentic-data',
          tag: 'Inference & AI infrastructure',
          title: 'NVIDIA ra kiến trúc tham chiếu xử lý dữ liệu cho AI agent',
          source: 'NVIDIA Developer Blog',
          date: '2026-12-01',
          url: 'https://developer.nvidia.com/blog/scaling-data-processing-for-agentic-workloads-with-nvidia-reference-architecture',
          highlight:
            'Hạ tầng dữ liệu truyền thống không đáp ứng được nhu cầu băng thông và độ trễ của AI agent, kiến trúc mới đảm bảo GPU không bị chờ dữ liệu, thúc đẩy triển khai AI doanh nghiệp ở quy mô lớn.',
          points: [
            'Giải quyết nghẽn cổ chai băng thông lưu trữ khi feeding GPU, yêu cầu tối thiểu 35 GB/s mỗi GPU cho tác vụ quét dữ liệu chuyên sâu.',
            'Sử dụng mạng scale-out Spectrum-X Ethernet cung cấp 50 GB/s mỗi GPU, vượt xa mức 12.5 GB/s của mạng scale-in truyền thống.',
          ],
        },
      ],
    },
    {
      id: 'd5-d6-d7',
      group: 'Hạ tầng',
      title: 'Các chủ đề AI/LLM · D5 / D6 / D7',
      articles: [
        {
          id: 'pinecone-foundationdb',
          tag: 'Inference & AI infrastructure',
          title: 'Pinecone chuyển data plane từ Postgres sang FoundationDB',
          source: 'Pinecone Blog',
          date: '2026-11-30',
          url: 'https://pinecone.io/blog/postgres-to-foundationdb',
          points: [
            'Chi phí hạ tầng metadata giảm mạnh nhờ chuyển từ managed Postgres sang tự host FoundationDB.',
            'Giải quyết vấn đề giới hạn transaction ID và số lượng table của Postgres khi scale lớn.',
          ],
        },
        {
          id: 'llamaindex-parsebench-2',
          tag: 'Model evaluation & benchmark',
          title: 'LlamaIndex: VLM tổng quát thua parser chuyên dụng khi phân tích',
          source: 'LlamaIndex Blog',
          date: '2026-12-03',
          url: 'https://llamaindex.ai/blog/the-frontier-of-document-parsing',
          points: [
            'ParseBench 2 đánh giá 56 hệ thống trên 6 khía cạnh gồm văn bản, định dạng, bảng, biểu đồ, grounding và biểu mẫu.',
            'Parser chuyên dụng đạt điểm trung bình tổng thể 83.6, cao hơn 8 điểm so với nhóm VLM tổng quát tốt nhất (75.6).',
          ],
        },
        {
          id: 'vespa-post-quantum',
          tag: 'Inference & AI infrastructure',
          title: 'Vespa Cloud triển khai mật mã hậu lượng tử cho hạ tầng tìm kiếm',
          source: 'Vespa Blog',
          date: '2026-12-04',
          url: 'https://blog.vespa.ai/vespa-cloud-post-quantum-cryptography',
          points: [
            'Lưu lượng nội bộ giữa các nút content đã sử dụng trao đổi khóa lai hậu lượng tử qua TLS 1.3 (nhóm X25519MLKEM768).',
            'API hướng khách hàng hiện dùng trao đổi khóa cổ điển X25519 nhưng sẽ sớm hỗ trợ khóa lai hậu lượng tử.',
          ],
        },
        {
          id: 'vnexpress-dia-chan-bao-mat',
          tag: 'AI governance, policy & law',
          title: '“Cơn địa chấn” đe dọa đánh sập lá chắn bảo mật Internet',
          source: 'VnExpress — Khoa học công nghệ',
          date: '2026-12-05',
          url: 'https://vnexpress.net/con-dia-chan-de-doa-danh-sap-la-chan-bao-mat-internet-5152545.html',
          highlight:
            'AI tạo ra rủi ro an ninh mạng hệ thống, buộc chính phủ và doanh nghiệp phải điều chỉnh chính sách và tiêu chuẩn bảo mật nhanh hơn dự kiến.',
          points: [
            'NSA phát cảnh báo khẩn về mối đe dọa từ AI đối với mật mã hiện hành và kêu gọi chuyển đổi sang mật mã hậu lượng tử.',
            'Liên minh gồm Amazon, Google, Microsoft, OpenAI ra tuyên bố chung ủng hộ hướng dẫn của chính phủ Mỹ.',
          ],
        },
      ],
    },
    {
      id: 'd7-governance',
      group: 'Chính sách',
      title: 'AI Governance, Policy & Law',
      articles: [
        {
          id: 'can-tho-ai',
          tag: 'AI governance, policy & law',
          title: 'Cần Thơ hướng tới trở thành trung tâm phát triển và ứng dụng AI của ĐBSCL',
          source: 'VietnamPlus — TTXVN',
          date: '2026-12-05',
          url: 'https://vietnamplus.vn/can-tho-huong-toi-tro-thanh-trung-tam-phat-trien-va-ung-dung-ai-cua-dbscl-post1151440.vnp',
          points: [
            'Ban hành Kế hoạch số 549/KH-UBND với lộ trình 3 giai đoạn từ 2026 đến 2030, tầm nhìn 2045.',
            'Mục tiêu 100% cơ sở dữ liệu dùng chung được chuẩn hóa và 60% quyết định điều hành nhà nước hỗ trợ bởi AI.',
          ],
        },
        {
          id: 'ong-lon-ai-cam-ket',
          tag: 'AI governance, policy & law',
          title: 'Các “ông lớn” AI Mỹ cam kết tăng cường giám sát an toàn mô hình',
          source: 'VietnamPlus — TTXVN',
          date: '2026-12-05',
          url: 'https://vietnamplus.vn/cac-ong-lon-ai-my-cam-ket-tang-cuong-giam-sat-an-toan-mo-hinh-post1152623.vnp',
          highlight:
            'Thiết lập khuôn khổ tự giám sát dưới áp lực chính phủ, ảnh hưởng đến quy trình phát triển, kiểm toán và triển khai mô hình AI toàn cầu.',
          points: [
            'Các công ty Google, Anthropic, OpenAI, xAI, Meta và Nvidia tham gia cam kết với chính quyền Tổng thống Trump.',
            'Hạn chót thiết lập tiêu chuẩn kiểm soát nội bộ là ngày 31/1/2027 và thuê kiểm toán bên ngoài vào cuối tháng 12/2026.',
          ],
        },
        {
          id: 'openai-anthropic-mat-ma',
          tag: 'AI governance, policy & law',
          title: 'OpenAI và Anthropic: lỗ hổng mật mã mới chưa phải nguy cơ tức thì',
          source: 'TechCrunch AI',
          date: '2026-12-05',
          url: 'https://techcrunch.com/2026/12/05/openai-and-anthropic-say-newfound-cryptography-vulnerabilities-arent-an-immediate-threat',
          points: [
            "NSA cảnh báo tiến bộ 'Super Intelligence' có thể ảnh hưởng đến mật mã hiện tại.",
            'OpenAI và Anthropic xác nhận tìm thấy điểm yếu toán học nhưng chưa gây nguy hiểm ngay lập tức.',
            'Các công ty công nghệ lớn cam kết nâng cấp hạ tầng số theo chỉ đạo chính phủ.',
          ],
        },
      ],
    },
    {
      id: 'd8-d9',
      group: 'Ứng dụng',
      title: 'Các chủ đề AI/LLM · D8 / D9',
      articles: [
        {
          id: 'openai-frontier-demand',
          tag: 'AI ứng dụng trong tài chính, kinh doanh',
          title: 'OpenAI: nhu cầu dùng mô hình suy luận cao cấp tăng 3,5 lần',
          source: 'OpenAI News',
          date: '2026-12-02',
          url: 'https://openai.com/index/the-demand-for-frontier-intelligence',
          points: [
            'Số lượng yêu cầu gửi đến mô hình suy luận lớn tăng gấp 3 lần sau 7 tháng, với tốc độ tăng 3,5x mỗi tuần trên mỗi người dùng doanh nghiệp hoạt động.',
            'Người dùng trong lĩnh vực kỹ thuật và IT sử dụng mô hình tiên tiến thường xuyên hơn so với bộ phận hành chính hoặc bán hàng.',
            'Có mối tương quan 0.34 giữa mức cải thiện điểm benchmark GDPval và tốc độ tăng trưởng sử dụng mô hình trên 19 bộ phận được nghiên cứu.',
          ],
        },
        {
          id: 'trimble-ai',
          tag: 'AI ứng dụng trong nhà máy, sản xuất',
          title: 'Trimble bổ sung AI cho thiết kế, thi công và vận hành dự án',
          source: 'Architosh',
          date: '2026-11-10',
          url: 'https://architosh.com/2026/11/trimble-announces-new-ai-in-trimble-connect-cde',
          points: [
            'Trimble công bố AI mới trên Trimble Connect, phủ 3 giai đoạn: thiết kế, thi công (build), vận hành (operate) của dự án xây dựng/hạ tầng.',
            'Thiết kế: generative design tham chiếu point cloud trực tiếp, tự động dựng mô hình kết cấu thép từ prompt, tự động phân loại điểm point cloud trong SketchUp (dự kiến ra mắt 2027).',
          ],
        },
        {
          id: 'hyundai-rotem',
          tag: 'AI ứng dụng trong nhà máy, sản xuất',
          title: 'Hyundai Rotem ra mắt tàu tốc độ cao mới và AI tự hành cho tàu điện hydro',
          source: 'Korea JoongAng Daily',
          date: '2026-09-23',
          url: 'https://koreajoongangdaily.com/business/hyundai-rotem-unveils-nextgen-highspeed-train-concept-and-ai-hydrogen-tram-tech/12889584',
          highlight:
            'Cho thấy AI tự hành đang được đưa vào phương tiện đường sắt đô thị chạy chung làn với giao thông công cộng, một bài toán an toàn khác hẳn so với tàu tốc độ cao chạy đường riêng.',
          points: [
            'Hyundai Rotem ra mắt mẫu concept tàu tốc độ cao thế hệ mới tại InnoTrans 2026 (Berlin), thiết kế cùng trung tâm R&D Namyang của Hyundai Motor, hướng thay thế đoàn tàu KTX đời đầu.',
            'Mẫu tàu mới mới ở giai đoạn mô hình thu nhỏ, chưa có quyết định sản xuất đại trà.',
          ],
        },
      ],
    },
    {
      id: 'github-trending',
      group: 'GitHub',
      title: 'GitHub Trending — repo đáng chú ý trong tuần',
      articles: [
        {
          id: 'yc-software-qm',
          tag: 'GitHub Trending',
          title: 'QM: harness AI agent dành cho làm việc nhóm, không khóa vendor',
          source: 'GitHub · yc-software/qm',
          meta: '★ 16,366 · +530/tuần',
          url: 'https://github.com/yc-software/qm',
          linkLabel: 'Mở repository',
          highlight:
            'QM giải quyết khoảng trống quan trọng trong hệ sinh thái agent AI - chuyển từ agent cá nhân sang agent nhóm với khả năng cộng tác thực sự.',
          points: [
            'Mỗi người và phòng có scoped memory, files, permissions và sandbox riêng biệt.',
            'Tích hợp đồng thời Slack và web app với cùng identity và configuration.',
            'Hỗ trợ admin control để cấu hình org-level security, sharing posture và chọn model khả dụng.',
          ],
        },
      ],
    },
    {
      id: 'github-releases',
      group: 'GitHub',
      title: 'GitHub Releases — thay đổi cần theo dõi',
      articles: [
        {
          id: 'inferact-redhat-dspark',
          tag: 'GitHub Releases',
          title: 'Inferact và Red Hat tăng tốc suy luận Kimi K3.1 Pro bằng DSpark',
          source: 'vLLM Blog',
          date: '2026-12-01',
          url: 'https://vllm.ai/blog/2026-12-01-inferact-redhat-speculative-decoding',
          linkLabel: 'Mở release',
          lede: 'Inferact và Red Hat AI công bố hai mô hình draft DSpark và DFlash2 để tăng tốc suy luận cho Kimi K3.1 Pro và Muse Spark Open qua kỹ thuật speculative decoding.',
          highlight:
            'Giải quyết nút thắt về tốc độ và chi phí suy luận cho các mô hình lớn, mở rộng khả năng triển khai thực tế thông qua tối ưu hóa hạ tầng serving và quản lý bộ nhớ hiệu quả hơn.',
          points: [
            'Phát hành checkpoint Kimi K3.1 Pro DSpark và Muse Spark Open DFlash2 thuộc dự án open-source Speculators.',
            'vLLM được cập nhật để hỗ trợ nhóm KV cache riêng cho model draft, tăng 15% dung lượng cache ở prefill và 19% ở decode.',
            'Kimi K3.1 Pro DSpark đạt 3.064 token/giây ở độ đồng thời 64 trên 24 GPU NVIDIA B300.',
          ],
        },
      ],
    },
  ],
}
