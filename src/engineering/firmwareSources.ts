import arduinoInoSource from '../../firmware/SmartHelmet_Arduino/SmartHelmet_Arduino.ino?raw';
import atmegaMainCSource from '../../firmware/SmartHelmet_ATmega128/main.c?raw';
import tpkLcdHeaderSource from '../../firmware/SmartHelmet_ATmega128/tpk_lcd8.h?raw';

export type FirmwareFileId = 'arduino' | 'atmega_main' | 'tpk_lcd8';

export interface FirmwareSourceDoc {
  id: FirmwareFileId;
  fileName: string;
  relPath: string;
  targetMcu: string;
  ideLabel: string;
  clockSpec: string;
  summaryKo: string;
  code: string;
}

export const FIRMWARE_SOURCES: readonly FirmwareSourceDoc[] = [
  {
    id: 'arduino',
    fileName: 'SmartHelmet_Arduino.ino',
    relPath: 'firmware/SmartHelmet_Arduino/SmartHelmet_Arduino.ino',
    targetMcu: 'Arduino Uno R3 (ATmega328P)',
    ideLabel: 'Arduino IDE 2.3.11 / arduino-cli 1.6.0',
    clockSpec: '16 MHz · UART 9600 bps TX (D1)',
    summaryKo:
      '헬멧 내부 DHT22/11(A0) + 상단 낙하물 초음파 HC-SR04 #1(D2/D3, 음속 c(T) 보정) + 5방향 택트(D6~D10) + 단일 적색 LED(D11) + 부저(D13) + UART 패킷 송신 (녹색 LED D12 및 후방 초음파 #2 D4/D5 제거 완료)',
    code: arduinoInoSource,
  },
  {
    id: 'atmega_main',
    fileName: 'main.c',
    relPath: 'firmware/SmartHelmet_ATmega128/main.c',
    targetMcu: 'ATmega128 (TPK-128V2.4)',
    ideLabel: 'Microchip Studio 7.0 (avr-gcc 5.4.0)',
    clockSpec: '14.7456 MHz · UBRR0=95 (0.0% 오차)',
    summaryKo:
      'UART0(PE0) 링버퍼 패킷 수신 + 외부 기준 DHT22/11(PF1, Timer3) + 16×16 PROGMEM 체감온도 표(512B) + HI_in >= HI_out + 3.0°C 경보 + 16×2 LCD(PA/PC) + 4자리 FND(PB/PG) + 8x 녹색 LED(PD0~7 Active Low) + 4KB EEPROM 사고 로그',
    code: atmegaMainCSource,
  },
  {
    id: 'tpk_lcd8',
    fileName: 'tpk_lcd8.h',
    relPath: 'firmware/SmartHelmet_ATmega128/tpk_lcd8.h',
    targetMcu: 'ATmega128 HD44780 8-bit Driver',
    ideLabel: 'Microchip Studio 7.0 헤더',
    clockSpec: 'PA0~PA7(DB0~7) · PC0~PC2(RS/RW/EN)',
    summaryKo:
      '수업 표준 tpk_lcd8 (2).h를 기반으로 PC3~PC7 상위 비트 보호 마스킹 및 블로킹 50ms 대기 개선을 적용한 16×2 CLCD 헤더 파일',
    code: tpkLcdHeaderSource,
  },
];
