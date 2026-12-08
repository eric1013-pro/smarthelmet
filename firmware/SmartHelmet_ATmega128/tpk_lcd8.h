/*
 * tpk_lcd8.h
 * 16x2 Character LCD (HD44780) 8-bit Interface for ATmega128 (TPK-128V2.4)
 * Adapted from WinAVR / Microchip Studio course header (tpk_lcd8 (2).h)
 *
 * Pin Mapping (TPK-128V2.4):
 *   RS = PC0 (J19 -> J27 Pin 4)
 *   RW = PC1 (J19 -> J27 Pin 5)
 *   EN = PC2 (J19 -> J27 Pin 6)
 *   DB7~DB0 = PA7~PA0 (J18 -> J28 Pins 7~14)
 *   Preserves PC3~PC7 cleanly during all control writes.
 */

#ifndef TPK_LCD8_H_
#define TPK_LCD8_H_

#ifndef F_CPU
#define F_CPU 14745600UL
#endif

#include <avr/io.h>
#include <util/delay.h>

#define LCD_DATA_PORT   PORTA
#define LCD_DATA_DDR    DDRA
#define LCD_CTRL_PORT   PORTC
#define LCD_CTRL_DDR    DDRC

#define LCD_RS_BIT      PC0
#define LCD_RW_BIT      PC1
#define LCD_EN_BIT      PC2

static inline void lcd_busy(void)
{
    _delay_us(80);
}

static inline void lcd_command(unsigned char cmd)
{
    lcd_busy();

    LCD_CTRL_PORT &= ~((1 << LCD_RS_BIT) | (1 << LCD_RW_BIT)); /* RS = 0, RW = 0 */
    LCD_DATA_PORT = cmd;
    LCD_CTRL_PORT |= (1 << LCD_EN_BIT);                        /* EN = 1 */
    _delay_us(2);
    LCD_CTRL_PORT &= ~(1 << LCD_EN_BIT);                       /* EN = 0 */

    /* Clear Display (0x01) and Return Home (0x02) require >= 1.52ms */
    if (cmd == 0x01 || cmd == 0x02) {
        _delay_ms(2);
    } else {
        _delay_us(50);
    }
}

static inline void lcd_init(void)
{
    LCD_DATA_DDR = 0xFF;
    LCD_CTRL_DDR |= (1 << LCD_RS_BIT) | (1 << LCD_RW_BIT) | (1 << LCD_EN_BIT);
    LCD_CTRL_PORT &= ~((1 << LCD_RS_BIT) | (1 << LCD_RW_BIT) | (1 << LCD_EN_BIT));

    _delay_ms(20);

    /* HD44780 8-bit hardware reset sequence */
    for (unsigned char step = 0; step < 3; step++) {
        LCD_DATA_PORT = 0x30;
        LCD_CTRL_PORT |= (1 << LCD_EN_BIT);
        _delay_us(2);
        LCD_CTRL_PORT &= ~(1 << LCD_EN_BIT);
        _delay_ms(5);
    }

    lcd_command(0x38); /* Function Set: 8-bit, 2 lines, 5x8 dots */
    lcd_command(0x08); /* Display OFF */
    lcd_command(0x01); /* Display Clear */
    lcd_command(0x06); /* Entry Mode: Increment, No Shift */
    lcd_command(0x0C); /* Display ON, Cursor OFF, Blink OFF */
}

static inline void lcd_data(unsigned char byte)
{
    lcd_busy();

    LCD_CTRL_PORT |= (1 << LCD_RS_BIT);   /* RS = 1 */
    LCD_CTRL_PORT &= ~(1 << LCD_RW_BIT);  /* RW = 0 */
    LCD_DATA_PORT = byte;
    LCD_CTRL_PORT |= (1 << LCD_EN_BIT);   /* EN = 1 */
    _delay_us(2);
    LCD_CTRL_PORT &= ~(1 << LCD_EN_BIT);  /* EN = 0 */
    _delay_us(50);
}

static inline void lcd_string(const char *str)
{
    unsigned char i = 0;
    while (str[i] != '\0') {
        lcd_data((unsigned char)str[i++]);
    }
}

static inline void lcd_display_clear(void)
{
    lcd_command(0x01);
}

static inline void lcd_cursor_home(void)
{
    lcd_command(0x02);
}

static inline void lcd_entry_mode(int ID, int S)
{
    unsigned char cmd = 0x04;
    if (ID == 1) cmd |= 0x02;
    if (S == 1) cmd |= 0x01;
    lcd_command(cmd);
}

static inline void lcd_display_OnOff(int D, int C, int B)
{
    unsigned char cmd = 0x08;
    if (D == 1) cmd |= 0x04;
    if (C == 1) cmd |= 0x02;
    if (B == 1) cmd |= 0x01;
    lcd_command(cmd);
}

static inline void lcd_cursordisplay_shift(int SC, int RL)
{
    unsigned char cmd = 0x10;
    if (SC == 1) cmd |= 0x08;
    if (RL == 1) cmd |= 0x04;
    lcd_command(cmd);
}

static inline void lcd_display_position(unsigned char row, unsigned char col)
{
    unsigned char r = (row >= 1 && row <= 2) ? (row - 1) : 0;
    unsigned char c = (col >= 1 && col <= 16) ? (col - 1) : 0;
    unsigned char cmd = (unsigned char)(0x80 | (r * 0x40 + c));
    lcd_command(cmd);
}

#endif /* TPK_LCD8_H_ */
