# Nguồn kiểm chứng · XTN01 Đại Kim Tự Tháp Giza

Cần kiểm chứng (từ Excel): **Số khối đá thường được ước tính khoảng 2,3 triệu** → đã đối chiếu [S1][S2]. Ghi trong kịch bản là "ước tính", không phải số đếm.

Quy tắc: mỗi con số trong script.md, overlay và episode.json mang mã [Sx]. Con số không có dòng ở đây thì không được lên hình.

| Mã | Con số / dữ kiện | Giá trị dùng | Nguồn | Ghi chú độ tin cậy |
|---|---|---|---|---|
| S1 | Số khối đá | khoảng 2,3 triệu | Britannica, "Great Pyramid of Giza" https://www.britannica.com/place/Great-Pyramid-of-Giza | Ước tính phổ biến. Lehner (The Treasures of the Pyramids, tr. 32–45, https://gizamedia.rc.fas.harvard.edu/documents/lehner_treasures_032-045.pdf) lưu ý lõi tháp có cả khối đá gốc tự nhiên, khối không đều: nói "ước tính". |
| S2 | Khối lượng trung bình một khối | khoảng 2,5 tấn | Lehner, sđd; EBSCO Research Starters "Great Pyramid" https://www.ebsco.com/research-starters/history/great-pyramid | Là số trung bình quy ước. Khối lớn nhất (đá granite phòng vua) nặng hơn nhiều; nói "trung bình". |
| S3 | Chiều cao ban đầu / cạnh đáy | 146,6 m / 230,3 m | IEEE Spectrum (2020) https://spectrum.ieee.org/how-many-people-did-it-take-to-build-the-great-pyramid ; cheops-pyramide.ch (146,59 m; cạnh TB ~230,36 m) https://www.cheops-pyramide.ch/khufu-pyramid/khufu-numbers.html | Dùng cho tham số mô hình 3D (builders). Hiện nay còn ~138–139 m do mất đỉnh và lớp vỏ. |
| S4 | Lực lượng thợ (góc tiền bạc) | 20.000–30.000 người | Britannica Kids "Pyramids of Giza" https://kids.britannica.com/students/article/Pyramids-of-Giza/630625 ; BBC History "The Private Lives of the Pyramid-builders" (20–25.000) https://www.bbc.co.uk/history/ancient/egyptians/pyramid_builders_01.shtml | Có tranh luận: Herodotus nói 100.000; Vaclav Smil (IEEE Spectrum 2020) tính chỉ dưới 7.000. Kịch bản phải nêu đây là ước tính của giới khảo cổ. |
| S5 | Thời gian xây | khoảng 20 năm | Britannica (dẫn Herodotus); IEEE Spectrum (khớp thời gian trị vì của Khufu) | Thời gian trị vì Khufu ~23 năm theo cheops-pyramide.ch; nói "khoảng 20 năm". |
| S6 | Niên đại | khoảng 2550 TCN (Khufu, c. 2551–2528 TCN) | Smarthistory "Pyramid of Khufu" https://smarthistory.org/pyramid-of-khufu ; Britannica (hoàn thành đầu thế kỷ 25 TCN) | Niên đại Ai Cập cổ lệch vài chục năm giữa các hệ thống; dùng "khoảng". |
| S7 | Giả thuyết dốc thẳng, xe trượt, con lăn, đòn bẩy | (không phải con số) | Britannica: giả thuyết khả dĩ nhất là đường dốc gạch-đất-cát, kéo bằng xe trượt | Cảnh 3D gắn nhãn "Giả thuyết" / "mô phỏng minh họa". |
| S8 | Khi cao 1/3, ~70% khối lượng đá đã xong | 1 − (2/3)³ ≈ 70% | Tính từ hình học kim tự tháp đều (thể tích phần trên tỉ lệ lập phương chiều cao còn lại), tham số S3 | Phép tính, không phải số khảo cổ. Bỏ qua lõi đá gốc và phòng bên trong nên chỉ là xấp xỉ. |
| S9 | Lõi đá vôi đẽo thô, vỏ đá vôi trắng Tura mài nhẵn, sáng lóa | (không phải con số) | Smarthistory "Pyramid of Khufu" https://smarthistory.org/pyramid-of-khufu ; Britannica (lõi đá vôi vàng) | |
| S10 | Làng thợ cạnh kim tự tháp | (không phải con số) | BBC History, Joyce Tyldesley "The Private Lives of the Pyramid-builders" https://www.bbc.co.uk/history/ancient/egyptians/pyramid_builders_01.shtml | Khoảng 5.000 thợ thường trực sống ở "pyramid village", tới 20.000 thợ thời vụ ở trại bên cạnh. |
| S11 | Cứ ~2 phút đặt một khối | ~2 phút/khối | cheops-pyramide.ch "Dimensions of the Cheops pyramid" https://www.cheops-pyramide.ch/khufu-pyramid/khufu-numbers.html | Giả định của trang: 2,5 triệu khối, 20 năm, ngày làm 10 giờ, 290–365 ngày/năm → 34–43 khối/giờ. Nói "theo một ước tính". |

## Dùng trong khung mẫu Bước 1
- Tiêu đề "2,3 triệu khối đá" → S1
- Nhãn "Một khối đá ~2,5 tấn" → S2
- Mô hình 146,6 m × 230,3 m → S3
- Thẻ tiền bạc "20.000–30.000 thợ" → S4
- Thanh thời gian 0 → 20 năm → S5 (vị trí "Năm thứ 13" chỉ minh họa tiến độ, không phải dữ kiện)
- Bản đồ "khoảng 2550 TCN" → S6
