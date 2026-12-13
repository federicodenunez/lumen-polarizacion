// Arduino UNO. Cada salida va a su LED a través de una resistencia de 220 ohmios.
// Teclas 1 a 8 alternan D2 a D9. 0 apaga, a enciende todos, ? consulta.
#include <Arduino.h>

const byte pines[] = {2,3,4,5,6,7,8,9};
byte encendidos = 0;

void informar() {
  Serial.print(F("LED8 "));
  Serial.println(encendidos);
}

void setup() {
  for (byte pin : pines) {
    digitalWrite(pin, LOW);
    pinMode(pin, OUTPUT);
  }
  Serial.begin(115200);
  informar();
}

void loop() {
  if (!Serial.available()) return;
  int orden = Serial.read();
  if (orden >= '1' && orden <= '8') encendidos ^= 1U << (orden - '1');
  else if (orden == '0') encendidos = 0;
  else if (orden == 'a') encendidos = 255;
  else if (orden != '?') return;
  if (orden != '?') {
    for (byte i=0; i<8; ++i)
      digitalWrite(pines[i], (encendidos & (1U << i)) ? HIGH : LOW);
  }
  informar();
}
