/************ AI prompt สำหรับการเขียนโค้ดของโปรเจ็ค tiny32_speedDetector ************/
ฉันกำลังจะทำโปรเจ็ค tiny32_speedDetector โดยใช้บอร์ด tiny32 ที่มี ESP32 เป็นตัวควบคุมหลัก ทำหน้าที่ตรวจสอบความเร็วและการเคลื่อนไหวของรถโฟล์คลิฟท์ (forklift) โดยมีรายละเอียดดังนี้

1. เชื่อมต่อกับ BLE iBeacon ในการตรวจจับค่า โดยดึงข้อมูลจาก iBeacon ดังนี้
1.1 Mac Address
1.2 Speed (km/h)
1.3 RPM (รอบต่อนาที)
1.4 Direction (forward, backward, stop)
1.5 ODO (ระยะทางสะสม)
1.6 Battery (ระดับแบตเตอรี่)
1.7 Version (เวอร์ชั่นของ iBeacon)

ตัวอย่างข้อมูลที่ได้รับจาก iBeacon
    [BR01 5C:53:10:5E:BA:3D]
    Speed   : 0.0 km/h (forward)
    RPM     : 0 rpm (forward)
    Direction: หยุดนิ่ง
    ODO     : 2 m
    Battery : 90 %
    Version : 1


2. โดยมีรายละเอียดการทำงานดังนี้

2.1 เมื่อเริ่มการทำงาน บอร์ด tiny32 จะทำการเชื่อมต่อกับ WiFi ถ้าไม่มีไม่มีการเชื่อมต่อ WiFi มาก่อน ให้เข้าไปสู่การทำงานใน AP Mode โดยใช้ไลบราลี่ WiFiManager เพื่อให้ผู้ใช้สามารถตั้งค่า SSID และ Password ของ WiFi ผ่านทาง web browser และเมื่อเชื่อมต่อ WiFi ได้แล้ว จะเข้ามาสู้การทำงานใน Normal mode โดยใน AP mode ให้ Blue LED กระพริบในอัตรา 0.1 วินาที และใน Normal mode ให้ Blue LED กระพริบในอัตรา 1 วินาที

2.2 ใน Normal mode บอร์ด tiny32 จะรับสัญญาณจาก iBeacon ที่มี Mac Address อยู่ในไฟล์ SPIFFS ชื่อ config.json แล้วแสดงค่าที่รับได้ผ่านทาง Serial monitor และ web browser โดย interface ต้องมีหน้าตาเวปที่สวยงามมีสีสันและมี greenergy_logo.png ซึ่งดูรูปแบบได้จากตัวอย่างกของโค้ดเดิมในโปรเจ็คนี้ในโฟเดอร์ /data/*

2.3  ใน Normal mode ให้ส่งข้อมุลผ่านทาง MQTT ไปยัง cloud server ตามความถี่ที่ตั้งค่าไว้ โดยมีรายละเอียดของข้อมูลที่ส่งผ่านทาง MQTT ดังนี้

    doc["timestamp"] = current timestamp in format "YYYY-MM-DD HH:MM:SS";
    doc["gateway_id"] = gatewayId;
    doc["gateway_fw"] = gatewayFw;
    doc["gateway_topic"] = mqtt_topic;
    doc["wifi_ssid"] = WiFi.SSID();
    doc["wifi_ip"] = WiFi.localIP().toString();
    doc["wifi_rssi"] = WiFi.RSSI();
    doc["client_id"] = NULL; //ถ้าไม่มีค่าให้ใส่ค่าว่างหรือค่าที่ต้องการ
    doc["client_fw"] = NULL; //ถ้าไม่มีค่าให้ใส่ค่าว่างหรือค่าที่ต้องการ
    doc["client_topic"] = NULL; //ถ้าไม่มีค่าให้ใส่ค่าว่างหรือค่าที่ต้องการ
    doc["client_rssi"] = NULL; //ถ้าไม่มีค่าให้ใส่ค่าว่างหรือค่าที่ต้องการ
    doc["counter"] = mqttCounter++;
    doc["param_1"] = iBeaconMacAddress; // iBeacon Mac Address
    doc["param_2"] = speed;   // Speed (km/h)
    doc["param_3"] = Direction;  // Direction (forward, backward, stop)
    doc["param_4"] = ODO_iBeacon;      // ODO (m) จาก iBeacon
    doc["param_5"] = ODO_esp32;     // ค่า ODO จากการที่ผุ้ใช้ทำการรีเซ็ตค่า ODO ผ่านทาง web browser
    doc["param_6"] = Battery;     // Battery (percentage)
    doc["param_7"] = RPM; // RPM (รอบต่อนาที)
    doc["param_8"] = RelayStatus;   // สถานะรีเลย์ 0=ปิด, 1=เปิด
    doc["param_9"] = 0;             // reserve
    doc["param_10"]= 0;             // reserve

2.3 เมื่อความเร็วที่อ่านได้จาก iBeacon เกินค่าที่กำหนด xxx km/h และมีการเชื่อมต่อกับ Telegram bot ให้ทำการส่งข้อความแจ้งเตือนผ่านทาง Telegram โดยมีข้อความดังนี้
    - "แจ้งเตือน! รถโฟล์คลิฟท์ [UnitName] กำลังเคลื่อนที่ด้วยความเร็ว [value] km/h."
    - RelayStatus = 1 (เปิดรีเลย์) เป็นไวลา xxx วินาที ตามค่าที่ตั้งไว้ในไฟล์ SPIFFS ชื่อ config.json

3. ในการทำงานของ web server จะมีรายละเอียดดังนี้

  3.1 ในโหมด AP Mode ESP32 จะสามารถทำงานเป็น web server ได้ โดยเข้าผ่าน http://<IP_ADDRESS> โดยต้องมี password default = 12345678 ที่สามารถเข้าได้ โดยจะแสดงหน้า web browser โดย interface ต้องมีหน้าตาเวปที่สวยงามมีสีสันและมี greenergy_logo.png ซึ่งดูรูปแบบได้จากตัวอย่างกของโค้ดเดิมในโปรเจ็คนี้ในโฟเดอร์ /data/*   โดยมีแท็บการทำงานใน web browser ดังนี้



  3.1.1 tab System Status 
    - แสดงชื่อของ UnitName, เวอร์ชั่นของ Firmware, IP Address ของบอร์ด, สถานะการเชื่อมต่อ WiFi, RSSI และ MQTT server, ปุ่มทดสอบ buzzer ให้มีเสียงดังขึ้น 2 beep, ปุ่มเปิด/ปิด รีเลย์, ปุ่มล้างข้อมูล SSID และ Password ของ WiFi ที่เคยตั้งค่าไว้, ปุ่ม reset บอร์ด

    3.1.2 iBeacon Status
    - แสดงสถานะการเชื่อมต่อ iBeacon, Mac Address, Speed (km/h), RPM (รอบต่อนาที), Direction (forward, backward, stop), ODO (ระยะทางสะสม), Battery (ระดับแบตเตอรี่), Version (เวอร์ชั่นของ iBeacon)

    - มีกราฟแสดงค่า Speed (km/h) และ RPM (รอบต่อนาที) แบบ real-time โดยใช้ไลบราลี่ Chart.js

  3.1.3 tab System Setting
    - มีช่องให้ใส่ชื่อของ UnitName เพื่อใช้ในการระบุชื่อของรถโฟล์คลิฟท์ โดยค่าที่ได้จะถูกเก็บใน SPIFFS ชื่อ config.json
    - มีช่องให้ใส่ค่า ODO (ระยะทางสะสม) ของรถโฟล์คลิฟท์ โดยค่าที่ได้จะถูกเก็บใน SPIFFS ชื่อ config.json
    - มีช่องให้ใส่ค่า threshold ของความเร็ว (km/h) ที่ต้องการให้แจ้งเตือนผ่านทาง Telegram bot โดยค่าที่ได้จะถูกเก็บใน SPIFFS ชื่อ config.json
    - มีช่องให้ใส่ค่าเวลา (วินาที) ที่ต้องการให้รีเลย์ทำงานเมื่อมีการแจ้งเตือนผ่านทาง Telegram bot โดยค่าที่ได้จะถูกเก็บใน SPIFFS ชื่อ config.json
    - มีปุ่ม reset ค่า ODO (ระยะทางสะสม) ของรถโฟล์คลิฟท์ ให้เป็น 0 โดยค่าที่ได้จะถูกเก็บใน SPIFFS ชื่อ config.json


  3.1.4 tab MQTT Setting
    - ตั้งค่า MQTT server, port, username, password, topic ที่ต้องการส่งข้อมูลไปยัง cloud server โดย default port = 1883, topic = sensors/data
    - ความถี่ในการส่งข้อมูลผ่านทาง MQTT โดย default = 5 วินาที
    - ค่าที่ได้จะถูกเก็บใน SPIFFS ชื่อ config.json


  3.1.5 tab Telegram Setting
    - มีช่องให้ใส่ BOTtoken และ chatID ของ Telegram bot เพื่อใช้ในการแจ้งเตือนผ่านทาง Telegram เพื่อผู้ใช้สามารถทำการเปลี่ยนแปลงค่าได้เอง
    - มีปุ่มสำหรับทดสอบการส่งข้อความแจ้งเตือนผ่านทาง Telegram
    - มีปุ่มเปิด/ปิด การแจ้งเตือนผ่านทาง Telegram
    - ค่าที่ได้จะถูกเก็บใน SPIFFS ชื่อ config.json

  3.1.6 tab Log
    - มีช่องแสดง log ผ่านทาง web browser โดยสามารถเลือกดู log ได้ตามช่วงเวลา
    - มีปุ่มสำหรับล้าง log ทั้งหมด
    - log จะถูกบันทึกในไฟล์ log.txt ใน SPIFFS และเมื่อไฟล์มีขนาดเกิน 1MB ให้ทำการเขียนทับไฟล์เดิม

  3.1.7 tab OTA Firmware
    - มีฟังก์ชั้น Update Firmware ผ่านทาง web browser โดยให้ user เลือกไฟล์ .bin ที่ต้องการอัปโหลดขึ้นไป


**************************************************************
- Source code ต่างๆ ที่อยู่ในโปรเจ็คนี้ในห้อง /data/* เป็นของโปรเจ็คอื่น ให้คุณเข้าศึกษา และไข ปรับปรุง ตามความต้องการของฉัน

- ก่อนอื่น ให้คุณทวนความเข้าใจความต้องการของฉัน แล้วสรุปให้ฉันอ่านก่อน ก่อนที่จะเริ่มทำการเขียนโปรแกรม และจากนั้นเมื่อฉันได้ตรวจสอบความเข้าใจของคุณแล้ว ให้ขออนุญาตในการให้คุณเขียนโปรแกรม