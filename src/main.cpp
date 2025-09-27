/***********************************************************************
 * Project      :     tiny32_v3_template
 * Description  :     Template coding for tiny32_v3 on vscode with platformIO
 * Hardware     :     tiny32_v3         
 * Author       :     Tenergy Innovation Co., Ltd.
 * Date         :     04/07/2022
 * Revision     :     1.0
 * Rev1.0       :     Origital
 * website      :     http://www.tenergyinnovation.co.th
 * Email        :     uten.boonliam@tenergyinnovation.co.th
 * TEL          :     +66 89-140-7205
 ***********************************************************************/
#include <Arduino.h>
#include <tiny32_v3.h>
#include <esp_task_wdt.h>
#include <BLEDevice.h>
#include <BLEUtils.h>
#include <BLEScan.h>
#include <BLEAdvertisedDevice.h>
#include <cmath>
#include <cstring>

/**************************************/
/*          Firmware Version          */
/**************************************/
String version = "0.1";

/**************************************/
/*          Header project            */
/**************************************/
void header_print(void)
{
Serial.printf("\r\n***********************************************************************\r\n");
Serial.printf("* Project      :     tiny32_v3_template\r\n");
Serial.printf("* Description  :     Template coding for tiny32_v3 on vscode with platformIO\r\n");
Serial.printf("* Hardware     :     tiny32_v3\r\n");
Serial.printf("* Author       :     Tenergy Innovation Co., Ltd.\r\n");
Serial.printf("* Date         :     04/07/2022\r\n");
Serial.printf("* Revision     :     %s\r\n",version);
Serial.printf("* Rev1.0       :     Origital\r\n");
Serial.printf("* website      :     http://www.tenergyinnovation.co.th\r\n");
Serial.printf("* Email        :     uten.boonliam@tenergyinnovation.co.th\r\n");
Serial.printf("* TEL          :     +66 89-140-7205\r\n");
Serial.printf("***********************************************************************/\r\n");
}

/**************************************/
/*        define object variable      */
/**************************************/
tiny32_v3 mcu;

/**************************************/
/*            GPIO define             */
/**************************************/


/**************************************/
/*       Constand define value        */
/**************************************/
// 10 seconds WDT
#define WDT_TIMEOUT 10

// BLE scan interval / window (ms converted to units inside library)
static constexpr uint32_t BLE_SCAN_DURATION_SECONDS = 1;      // each scan window
static constexpr uint32_t BLE_SCAN_INTERVAL_MS      = 1000;   // start scan every 1s

// Target BR01 (iBeacon) MAC address (uppercase colon separated)
static const char *TARGET_BR01_MAC = "5C:53:10:5E:BA:3D"; // เปลี่ยนตามอุปกรณ์จริง หากต้องการจับทุกตัวปล่อยเป็น ""

// Threshold to consider near-zero speed / rpm
static constexpr float EPS_SPEED = 0.05f;

struct Br01Reading
{
    String mac;
    float speedKmh = 0.0f;
    int rpm = 0;
    uint32_t odoMeters = 0;
    uint8_t batteryPercent = 0;
    uint8_t version = 0;
    bool forward = true;
};

static BLEScan *g_scan = nullptr;
static Br01Reading g_latestReading;
static bool g_hasReading = false;
static unsigned long g_lastPrint = 0;
static unsigned long g_lastScanStart = 0;

static bool parseBr01Payload(const std::string &payload, const String &addr, Br01Reading &out)
{
    if (payload.size() < 16)
    {
        return false;
    }

    const uint8_t *data = reinterpret_cast<const uint8_t *>(payload.data());
    out.mac = addr;

    auto read_u16_le = [](const uint8_t *ptr) -> uint16_t {
        return static_cast<uint16_t>(ptr[0]) | (static_cast<uint16_t>(ptr[1]) << 8);
    };

    uint16_t rawSpeed = read_u16_le(&data[6]);
    bool forward = rawSpeed < 0x8000;
    float speed = forward ? rawSpeed : static_cast<float>(0x10000UL - rawSpeed);
    out.speedKmh = speed * 0.1f;
    out.forward = forward;

    uint16_t rawRpm = read_u16_le(&data[8]);
    bool rpmForward = rawRpm < 0x8000;
    int rpmValue = rpmForward ? rawRpm : static_cast<int>(0x10000UL - rawRpm);
    out.rpm = rpmValue;
    if (!rpmForward)
    {
        out.forward = false;
    }

    out.odoMeters = static_cast<uint32_t>(data[10]) |
                    (static_cast<uint32_t>(data[11]) << 8) |
                    (static_cast<uint32_t>(data[12]) << 16) |
                    (static_cast<uint32_t>(data[13]) << 24);

    out.batteryPercent = data[14];
    out.version = data[15];

    return true;
}

class Br01AdvertisedDeviceCallbacks : public BLEAdvertisedDeviceCallbacks
{
    void onResult(BLEAdvertisedDevice advertisedDevice) override
    {
        if (!advertisedDevice.haveManufacturerData())
        {
            return;
        }

        const std::string &manu = advertisedDevice.getManufacturerData();
        Br01Reading reading;
        String addr = advertisedDevice.getAddress().toString().c_str();
        addr.toUpperCase();
        if (!parseBr01Payload(manu, addr, reading))
        {
            // Uncomment for debugging other advertisers
            // Serial.printf("Unknown manufacturer data from %s len=%u\n", addr.c_str(), manu.length());
            return;
        }

        if (TARGET_BR01_MAC && strlen(TARGET_BR01_MAC) > 0)
        {
            if (!reading.mac.equalsIgnoreCase(TARGET_BR01_MAC))
            {
                return;
            }
        }

        g_latestReading = reading;
        g_hasReading = true;

        unsigned long now = millis();
        if (now - g_lastPrint >= 1000)
        {
            g_lastPrint = now;
            const char *dirText = (fabs(reading.speedKmh) < EPS_SPEED && reading.rpm == 0)
                                    ? "Stopped"
                                    : (reading.forward ? "Forward" : "Reverse");

            Serial.println();
            Serial.printf("[BR01 %s]\n", reading.mac.c_str());
            Serial.printf("  Speed   : %.1f km/h\n", reading.speedKmh);
            Serial.printf("  RPM     : %d rpm\n", reading.rpm);
            Serial.printf("  Direction: %s\n", dirText);
            Serial.printf("  ODO     : %lu m\n", static_cast<unsigned long>(reading.odoMeters));
            Serial.printf("  Battery : %u %%\n", reading.batteryPercent);
            Serial.printf("  Version : %u\n", reading.version);
        }
    }
};

/**************************************/
/*       eeprom address define        */
/**************************************/

/**************************************/
/*        define global variable      */
/**************************************/

/**************************************/
/*           define function          */
/**************************************/


/***********************************************************************
 * FUNCTION:    setup
 * DESCRIPTION: setup process
 * PARAMETERS:  nothing
 * RETURNED:    nothing
 ***********************************************************************/
void setup()
{
    Serial.begin(115200);
    header_print();

    Serial.println("Configuring WDT...");
    esp_task_wdt_init(WDT_TIMEOUT, true); // enable panic so ESP32 restarts
    esp_task_wdt_add(NULL);               // add current thread to WDT watch
    mcu.buzzer_beep(2);

    BLEDevice::init("tiny32-BR01-Scanner");
    BLEDevice::setPower(ESP_PWR_LVL_P3);

    g_scan = BLEDevice::getScan();
    g_scan->setAdvertisedDeviceCallbacks(new Br01AdvertisedDeviceCallbacks(), true);
    g_scan->setInterval(160);  // default values
    g_scan->setWindow(120);
    g_scan->setActiveScan(true);

    Serial.println("Scanning for BR01 iBeacon...");
}

 /***********************************************************************
 * FUNCTION:    loop
 * DESCRIPTION: loop process
 * PARAMETERS:  nothing
 * RETURNED:    nothing
 ***********************************************************************/
void loop()
{
    esp_task_wdt_reset();
    unsigned long now = millis();
    if (g_scan && (now - g_lastScanStart >= BLE_SCAN_INTERVAL_MS))
    {
        g_lastScanStart = now;
        g_scan->start(BLE_SCAN_DURATION_SECONDS, false);
        g_scan->clearResults();
    }

    vTaskDelay(pdMS_TO_TICKS(50));
}
