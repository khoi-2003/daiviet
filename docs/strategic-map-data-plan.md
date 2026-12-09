# Bản đồ chiến lược địa lý – quy ước dữ liệu

## Mục tiêu

Thay bản đồ đa giác minh họa 21 vùng bằng bản đồ địa lý có nền địa hình, bờ biển, sông lớn, đường biên quốc gia và các đơn vị chiến lược có thể chọn. Lớp nền địa hình và lớp chính trị phải tách biệt để có thể bật/tắt độc lập.

## Nguồn dữ liệu nền

- **Natural Earth 1:10m – Natural Earth I with Shaded Relief**: nền địa hình màu, bóng đổ địa hình và lớp phủ tự nhiên. Phiên bản large được công bố ở kích thước 21.600 × 10.800; có thể cắt vùng Đông Dương và khu vực Hoa Nam để giảm dung lượng. Natural Earth cho phép sử dụng miễn phí, kể cả thương mại; vẫn giữ dòng ghi công trong game.
  - https://www.naturalearthdata.com/downloads/10m-raster-data/10m-natural-earth-1/
  - https://www.naturalearthdata.com/downloads/10m-raster-data/
- **geoBoundaries ADM1**: tham chiếu hình học hành chính hiện đại để tạo đường chia vùng có hình dạng địa lý thật, không phải để tuyên bố đây là địa giới thế kỷ XV.
  - Việt Nam: https://www.geoboundaries.org/api/current/gbOpen/VNM/ADM1/
  - Trung Quốc: https://www.geoboundaries.org/api/current/gbOpen/CHN/ADM1/
  - Lào: https://www.geoboundaries.org/api/current/gbOpen/LAO/ADM1/
  - Campuchia: https://www.geoboundaries.org/api/current/gbOpen/KHM/ADM1/
  - API metadata cung cấp năm đại diện, nguồn, giấy phép và URL GeoJSON giản lược. Phải lưu metadata/ghi công tương ứng với đúng bản dữ liệu đã tải.
- **Natural Earth 1:10m physical vectors**: đường bờ, đất liền, sông/hồ và địa vật tự nhiên.
  - https://www.naturalearthdata.com/downloads/10m-physical-vectors/

## Quy tắc lịch sử năm 1428

Không dùng tên tỉnh hiện đại làm tên đơn vị hành chính của Đại Việt năm 1428. Đơn vị cấp cao của Đại Việt khi khởi đầu chiến dịch là **năm đạo**; dưới đạo có lộ/trấn và các cấp phủ, châu, huyện, xã.

| Đạo | Các lộ/trấn được ghi nhận trong tư liệu |
|---|---|
| Đông đạo | Thượng Hồng, Hạ Hồng, Nam Sách Thượng, Nam Sách Hạ, trấn An Bang |
| Bắc đạo | Bắc Giang, Thái Nguyên, Lạng Giang |
| Tây đạo | Tam Giang, Tuyên Quang, Hưng Hóa, Gia Hưng |
| Nam đạo | Khoái Châu, Lý Nhân, Tân Hưng, Kiến Xương, Thiên Trường |
| Hải Tây đạo | Thanh Hóa, Nghệ An, Tân Bình, Thuận Hóa |

Danh sách trên là cấp lộ/trấn được tài liệu dẫn lại, không phải một bộ polygon tỉnh hoàn chỉnh. Khi chuyển thành vùng gameplay, cần lưu các trường historicalName, historicalLevel, historicalCircuit, geometrySource và confidence. Nếu chưa xác định được ranh giới, đánh dấu reconstructed thay vì gắn nhãn chính xác giả tạo.

Champa, Lan Xang và Khmer phải có các vùng chiến lược riêng. Chỉ dùng tên địa danh lịch sử khi có nguồn; các vùng chia nhỏ phục vụ gameplay mà thiếu địa giới xác thực phải ghi rõ là vùng mô phỏng.

## Trung Quốc là NPC, không phải phe khởi đầu

Nhà Minh vẫn là một NationState do AI điều khiển, để giữ ngoại giao, thương mại, quan hệ biên giới và sự kiện lịch sử. Không hiển thị Nhà Minh trong danh sách quốc gia người chơi có thể chọn. Bản đồ chỉ cần thể hiện phần Hoa Nam/biên giới phía nam đủ phục vụ gameplay; không cần dựng toàn bộ bản đồ Trung Quốc thành vùng có thể chơi.

## Hiển thị và tương tác

1. Nền địa hình luôn nằm dưới lớp chính trị.
2. Biên giới quốc gia nét đậm; ranh giới đơn vị chiến lược nét mảnh hơn.
3. Tên vùng chỉ xuất hiện ở mức zoom phù hợp; thành trì, kinh đô, quân đội là lớp gameplay riêng.
4. Lớp sở hữu lãnh thổ dùng màu bán trong suốt để vẫn nhìn thấy địa hình.
5. Minimap và bản đồ chính phải dùng cùng một hệ tọa độ, cùng dữ liệu vùng và cùng bộ xử lý chọn vùng.
6. Giữ dữ liệu bản đồ cũ cho đến khi dữ liệu mới được kiểm tra và mọi hệ thống gameplay đã chuyển đổi an toàn.

## Nguồn lịch sử tham khảo

- Cục Văn thư và Lưu trữ nhà nước, “Kỳ I: Địa giới hành chính Việt Nam thời kỳ quân chủ”: https://www.archives.org.vn/gioi-thieu-tai-lieu-nghiep-vu/ky-i-dia-gioi-hanh-chinh-viet-nam-thoi-ky-quan-chu.htm
- Cổng thông tin tỉnh Hải Dương, “Hải Dương thời Lê sơ (1428–1527)”: https://web01.haiduong.gov.vn/Lists/TinTuc/Attachments/11939/LICH%20SU%20HAI%20DUONG%20tap%202.pdf
- Cổng thông tin tỉnh Quảng Ninh, tư liệu về An Bang thời Lê sơ: https://quangninh.gov.vn/Trang/ChiTietBVGioiThieu.aspx?bvid=558

## Cảnh báo về niên đại

Địa giới geoBoundaries hiện đại chỉ được dùng làm khung hình học tham chiếu. Không được trình bày đường ranh ADM1 hiện đại như địa giới lịch sử năm 1428. Việc dựng lại ranh giới lịch sử phải dựa trên tư liệu riêng và có mức độ tin cậy rõ ràng.


## Nền địa hình và lớp ranh giới tham chiếu đã tích hợp trên nhánh phát triển

- Nền địa hình hiện dùng dịch vụ **Esri World Terrain Base** (shaded relief, bathymetry và coastal water features), cắt theo vùng khoảng 91.5°E–114.5°E, 4.5°N–27.5°N. Dịch vụ công bố nguồn tổng hợp từ Esri, USGS và NOAA; trang dịch vụ ghi chú lớp nền đã ở trạng thái mature support / no longer updated.
  - REST service: https://server.arcgisonline.com/ArcGIS/rest/services/World_Terrain_Base/MapServer
  - Điều khoản/ghi công Esri: https://goto.arcgisonline.com/maps/World_Terrain_Base
- Lớp ranh giới hành chính ADM1 tham chiếu tải từ **World Administrative Divisions VD Outlines**, trường dữ liệu gồm NAME, COUNTRY, ISO_CC; nguồn ghi công Esri và Garmin.
  - Layer: https://services-eu1.arcgis.com/yoXhG0a1ytsGCGVw/ArcGIS/rest/services/World_Administrative_Divisions_VD_Outlines/FeatureServer/0
  - Đây là địa giới hiện đại, chỉ dùng để nhìn tham khảo/kiểm tra hình học; không phải ranh giới Đại Việt, Champa, Lan Xang, Khmer hoặc Nhà Minh năm 1428.
- Nền raster và lớp ADM1 hiện được tải trực tuyến khi mở bản đồ. Nếu không có kết nối hoặc dịch vụ ngoài ngừng hoạt động, lớp tham chiếu sẽ không xuất hiện; cần bổ sung gói dữ liệu offline được kiểm tra giấy phép ở giai đoạn đóng gói phát hành.
- Các polygon gameplay cũ vẫn còn trên nhánh ở giai đoạn chuyển tiếp. Không được tuyên bố rằng chúng đã được thay bằng ranh giới lịch sử xác thực. Bước tiếp theo là biên tập dữ liệu vùng gameplay từ năm đạo và các lộ/trấn được ghi nhận, đồng thời kiểm tra lại từng vùng trước khi chuyển các hệ thống kinh tế, quân đội, thành trì, lưu game và chiến đấu sang ID mới.


## Lớp ranh giới geoBoundaries đã triển khai trong Phaser

- Cảnh bản đồ tải lớp ADM1 giản lược cho VNM, CHN, LAO và KHM từ geoBoundaries API. Tài liệu API công bố endpoint metadata và trường simplifiedGeometryGeoJSON; metadata VNM hiện ghi boundaryYearRepresented=2008, boundarySource=geoBoundaries/Wikipedia và boundaryLicense=Public Domain. Vì vậy lớp này là tham chiếu hiện đại, không phải bản đồ lịch sử.
- Cảnh tải thêm ADM0 để vẽ đường viền quốc gia đậm hơn, đồng thời vẽ ADM1 mảnh hơn. Lớp đường biên này được nối với nút bật/tắt ranh giới.
- Các nhãn Đông đạo, Bắc đạo, Tây đạo, Nam đạo và Hải Tây đạo là điểm neo xấp xỉ để định hướng trên bản đồ; không phải tọa độ khảo sát lịch sử.
- Champa không có đường biên quốc gia hiện đại riêng trong bộ dữ liệu này; không được suy diễn ranh giới Champa từ đường biên tỉnh Việt Nam hiện đại.
- Việc tải dữ liệu vẫn phụ thuộc kết nối Internet và dịch vụ geoBoundaries. Nếu dịch vụ lỗi, game giữ nền địa hình và các lớp gameplay hiện có, đồng thời ghi cảnh báo console.
- **Giới hạn hiện tại:** 21 vùng gameplay cũ vẫn còn là các vùng tương tác; ranh giới ADM1 mới hiện là lớp tham khảo trực quan, chưa thay thế province IDs trong kinh tế, quân đội, thành trì, AI và save. Cần hoàn thành chuyển đổi dữ liệu có kiểm thử trước khi xóa vùng cũ.


## Ghi chú về nhãn vùng và lớp quốc gia

- Nhãn năm đạo được neo tại vị trí xấp xỉ trên bản đồ để giúp định hướng; chúng không thay thế việc dựng polygon cho từng lộ/trấn.
- Đã bổ sung nhãn tên năm thế lực trên bản đồ (Nhà Minh, Đại Việt, Lan Xang, Chân Lạp, Champa). Tất cả nhãn thuộc lớp labels nên có thể bật/tắt cùng nhãn tỉnh.
- Champa được ghi nhận qua các địa danh/vùng lịch sử thường dùng trong dữ liệu chiến dịch hiện tại: Vijaya (Đồ Bàn), Kauthara và Panduranga. Các vùng này là nhãn địa lý tham chiếu cho chiến dịch; chưa có đường biên polygon thế kỷ XV được xác minh trong repo.
- Các vùng Angkor, Tôn Lê Sap, Hạ Mê Kông, Luang Prabang, Viêng Chăn và vùng cao Lan Xang hiện là vùng chiến lược gameplay; không nên gọi là tỉnh hành chính xác thực năm 1428.
- Những vùng ở Hoa Nam trên bản đồ chỉ thể hiện phạm vi cần thiết cho chiến dịch; không hàm ý người chơi có thể chọn Nhà Minh.


## Trạng thái triển khai bản đồ địa lý (nhánh feature/geographic-strategic-map)

- Các polygon ADM1 từ geoBoundaries hiện được dùng làm vùng bấm trên bản đồ chính; mỗi đơn vị hiện đại được gom về một province ID gameplay ổn định theo tâm địa lý và nhóm quốc gia/vùng. Cách gom này là **quy ước gameplay tạm thời**, không phải phục dựng ranh giới 1428.
- Sau khi lớp ADM1 tải thành công, vùng bấm sơ đồ cũ, đường viền cũ và nhãn đặt theo tọa độ sơ đồ cũ được tắt/loại bỏ; tên vùng, điểm thành trì, quân đội và nhãn khu dân cư dùng cùng phép chiếu địa lý.
- Phân vùng VNM được tách theo các dải vĩ độ rộng để tránh gán toàn bộ miền Trung và Nam hiện đại cho một vùng lịch sử duy nhất. Ranh giới giữa Đại Việt, Champa và vùng Khmer vẫn chỉ là mô phỏng chiến dịch, cần biên tập thủ công bằng tư liệu lịch sử.
- Nút bật/tắt ranh giới điều khiển cả lớp polygon ADM1; lớp địa hình có thể bật/tắt độc lập.
- **Chưa có gói GeoJSON offline**: khi mất mạng hoặc API geoBoundaries không truy cập được, game dùng lớp dự phòng hiện có. Bản đồ chưa được xem là bản phát hành hoàn chỉnh.
- **Chưa có polygon lịch sử năm 1428**: dữ liệu năm đạo/lộ/trấn trong `historicalRegions1428.json` vẫn là danh mục lịch sử; không được tô màu hoặc trình bày đường ADM1 hiện đại như biên giới lịch sử.


## Tách riêng bản đồ đầu Lê sơ và thời Lê Thánh Tông

- **Không dùng chung một bộ ranh giới cho mọi năm.** Chiến dịch khởi đầu năm 1428 phải dùng cấu trúc hành chính đầu Lê sơ (5 đạo và các đơn vị trực thuộc theo tư liệu phù hợp). Đây là lớp thời gian riêng.
- Từ **1466**, cải cách dưới thời Lê Thánh Tông bãi bỏ hệ thống 5 đạo, tổ chức 12 đạo/thừa tuyên và phủ Trung Đô. Năm **1469** có các đổi tên như Quốc Oai → Sơn Tây, Bắc Giang → Kinh Bắc, Nam Sách → Hải Dương, Thiên Trường → Sơn Nam. Năm **1471** lập thêm thừa tuyên Quảng Nam sau khi mở rộng lãnh thổ về phía nam. Vì vậy bản đồ 1466, 1469 và 1471 phải là các snapshot khác nhau.
- Năm **1490** thường được ghi nhận với 13 xứ thừa tuyên; đây là mốc cuối thế kỷ XV, không đồng nhất với cấu trúc năm 1428 hay mặc định áp dụng cho toàn bộ triều Lê sơ.
- Đã thêm `src/game/data/historicalRegionsLeThanhTong.json` làm danh mục mốc thời gian độc lập. File này hiện chỉ chứa danh mục/tên gọi và quy tắc hiển thị, **chưa chứa polygon địa giới**. Không được dựng đường biên giả từ các tỉnh hiện đại hoặc sao chép polygon giữa các mốc.
- Nguồn đối chiếu ban đầu: tài liệu lịch sử địa phương Quảng Ngãi trích dẫn *Đại Việt sử ký toàn thư* và *Phủ biên tạp lục* về các mốc 1466, 1469, 1471; cần tiếp tục kiểm chứng danh sách và phạm vi từng đơn vị trước khi đưa vào gameplay.


## Đối chiếu lại danh mục 5 đạo năm 1428 và các mốc Lê Thánh Tông

- Danh mục 1428 được rà soát theo tư liệu về 5 đạo: Đông đạo (Thượng Hồng, Hạ Hồng, Nam Sách Thượng, Nam Sách Hạ, An Bang); Bắc đạo (Bắc Giang, Thái Nguyên, Lạng Giang); Tây đạo (Tam Giang, Tuyên Quang, Hưng Hóa, Gia Hưng); Nam đạo (Khoái Châu, Lý Nhân, Tân Hưng, Kiến Xương, Thiên Trường); Hải Tây đạo (Thanh Hóa, Nghệ An, Tân Bình, Thuận Hóa). Đã bổ sung Gia Hưng vào dữ liệu Tây đạo.
- Mốc 1466 trong dữ liệu giữ đúng 12 tên thừa tuyên và phủ Trung Đô được ghi riêng. Mốc 1469 tách riêng việc định lại bản đồ và đổi tên Quốc Oai → Sơn Tây, Bắc Giang → Kinh Bắc, Nam Sách → Hải Dương, Thiên Trường → Sơn Nam. Mốc 1471 mới bổ sung Quảng Nam. Mốc 1490 dùng danh mục 13 xứ với Ninh Sóc thay tên Thái Nguyên.
- GameScreen hiện hiển thị nhãn mốc hành chính theo năm chiến dịch: 1428–1465, 1466–1468, 1469–1470, 1471–1489 và từ 1490. Nhãn chỉ thông báo mô hình hành chính tương ứng; không tuyên bố rằng polygon hiện tại là đường biên lịch sử.
- Nguồn đối chiếu chính: Trung tâm Lưu trữ quốc gia I, bài “Địa giới hành chính Việt Nam thời kỳ quân chủ” (phần Lê sơ); *Lịch sử Hải Dương*, tập 2, chương “Hải Dương thời Lê sơ”; bài của Viện Sử học về 13 đạo thừa tuyên thời Lê sơ.


## Danh mục hành chính theo niên đại trên giao diện

- GameScreen có nút **Địa giới theo niên đại** trong khu vực lớp bản đồ. Khi mở, bảng liệt kê các đơn vị hành chính theo năm chiến dịch hiện tại.
- 1428–1465: hiển thị 5 đạo và danh sách lộ/trấn trực thuộc lấy từ `historicalRegions1428.json`.
- Từ 1466: lấy danh mục thừa tuyên từ snapshot gần nhất không vượt quá năm hiện tại trong `historicalRegionsLeThanhTong.json`. Snapshot 1471 chứa đầy đủ 13 tên, không chỉ tên Quảng Nam mới lập.
- Bảng chỉ hiển thị danh mục tên gọi và chú giải nguồn; không giả lập đường biên polygon. Khi chưa có dữ liệu địa giới lịch sử đáng tin cậy, giao diện cảnh báo rõ giới hạn này.


### Dị danh trong danh mục năm 1490

- Không tự ý chuẩn hóa mọi bản ghi thành một tên duy nhất: Cục Văn thư và Lưu trữ nhà nước ghi **Ninh Sóc (Thái Nguyên đổi tên)** và **An Quảng**; danh mục hiện vật Hồng Đức bản đồ của Viện Nghiên cứu Hán Nôm ghi **Thái Nguyên** và **An Bang**.
- Dữ liệu 1490 lấy tên Thái Nguyên và An Bang theo danh mục hiện vật Hồng Đức bản đồ, đồng thời lưu dị danh Ninh Sóc và An Quảng trong `sourceNameVariants`. Giao diện có chú thích khi người chơi ở năm 1490 trở đi.
- Hai nguồn có thể đang phản ánh cách ghi tên khác nhau trong các bản sao/tổng hợp; cần đối chiếu trực tiếp các trang bản đồ và mục lục gốc trước khi chốt nhãn chính thức.


## Biểu tượng thành trì, thương mại và tài nguyên

- **Thành trì/tên tỉnh:** ưu tiên địa danh và trung tâm lịch sử có căn cứ. Thành chính, kinh đô và trấn thủ là các cấp hiển thị riêng; không tự tạo tên thành cổ cụ thể khi chưa có tư liệu.
- **Thôn, phố chợ, bến phụ và điểm sản xuất:** được phép thêm dưới dạng mô phỏng/dã sử để tạo chiều sâu chiến lược. Tên chung như “Thôn nông nghiệp [vùng]” hoặc “Phố chợ [vùng]” không được trình bày như địa danh lịch sử đã xác nhận.
- **Cảng/bến:** dữ liệu đặt trong `PORTS_BY_PROVINCE`; mỗi mục có mức chứng cứ. Một số tên là địa danh/vùng giao thương gợi ý, một số bến sông/cảng địa phương chỉ là điểm gameplay.
- **Tài nguyên:** dữ liệu nền suy ra từ địa hình (lúa gạo ở đồng bằng, lâm sản và khoáng sản tiềm năng ở miền núi, thủy sản ở duyên hải/cửa sông) rồi bổ sung hồ sơ vùng trong `REGIONAL_RESOURCE_PROFILES`. Trường `gameplayOnly` đánh dấu gợi ý dã sử hoặc giả lập, không khẳng định có mỏ khảo cổ đã xác nhận.
- **Lớp hiển thị:** người chơi có thể bật/tắt riêng thành-thôn, tài nguyên và cảng/bến. Các biểu tượng chỉ hiện khi zoom đủ gần; chọn tỉnh vẫn là thao tác chính để xem đầy đủ danh sách địa điểm, tài nguyên và ghi chú chứng cứ.
- **Quy ước thiết kế:** không cần biến mọi biểu tượng thành dữ kiện khảo cổ. Chỉ thành trì trọng yếu và tên tỉnh/đơn vị hành chính cần bám sát lịch sử; các điểm kinh tế phụ được phép linh hoạt nhưng phải ghi rõ tính mô phỏng.
