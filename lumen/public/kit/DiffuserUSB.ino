// ESP32-CAM AI Thinker, sensor GC2145. Compatible con HOLA, AUTO y FOTO.
// Compilar con los dos --wrap indicados en compilar.sh. Sin Wi-Fi, flash ni SD.
#include <Arduino.h>
#include "esp_camera.h"
#include "img_converters.h"
#include "soc/soc.h"
#include "soc/gpio_reg.h"

static bool raw = false;
static bool iniciado = false;
static bool manual = false;
static int ancho = 0;
static int reloj = 0;
static uint32_t linea_ns = 0;
static char orden[48];
static size_t usados;
static bool larga;

extern "C" esp_err_t __real_ll_cam_set_sample_mode(void*,pixformat_t,uint32_t,uint16_t);
extern "C" int __real_esp32_camera_gc2145_init(sensor_t*);

// El GC2145 puede entregar un byte Bayer por pulso. Se reutiliza SOLO la
// ruta de transferencia de un byte del controlador ESP32. No se modifica
// la identidad del sensor, sus operaciones SCCB ni la librería instalada.
extern "C" esp_err_t __wrap_ll_cam_set_sample_mode(void* cam,pixformat_t fmt,uint32_t freq,uint16_t pid) {
  if (raw && pid==GC2145_PID)
    return __real_ll_cam_set_sample_mode(cam,PIXFORMAT_GRAYSCALE,freq,OV3660_PID);
  return __real_ll_cam_set_sample_mode(cam,fmt,freq,pid);
}
static int formatoBayer(sensor_t* s, pixformat_t) {
  int err=s->set_reg(s,0xfe,255,0);
  err|=s->set_reg(s,0x84,0x1f,0x17);
  err|=s->set_reg(s,0x89,0x20,0);
  s->pixformat=PIXFORMAT_RAW;
  return err;
}
extern "C" int __wrap_esp32_camera_gc2145_init(sensor_t* s) {
  const int err=__real_esp32_camera_gc2145_init(s);
  if (!err && raw) s->set_pixformat=formatoBayer;
  return err;
}

static int reg(int r) {
  auto s=esp_camera_sensor_get();
  return s->get_reg(s,r,255);
}
static bool poner(int r,int v, int m=255) {
  auto s=esp_camera_sensor_get();
  return s->set_reg(s,r,m,v)==0;
}
static int exposicion() { return ((reg(3)&31)<<8) | reg(4); }

// Mediana de periodos HREF. Se agrupan 8 intervalos para reducir cuantización.
static uint32_t medirLinea() {
  uint32_t bordes[145], muestras[18], limite=micros();
  int i=0;
  bool anterior=false;
  while (i<145 && (uint32_t)(micros()-limite)<900000) {
    bool activo=(REG_READ(GPIO_IN_REG) & (1UL<<23)) != 0;
    if (!anterior && activo) bordes[i++]=micros();
    anterior=activo;
  }
  if (i!=145) return 0;
  for (int j=0;j<18;++j) {
    uint32_t valor=(bordes[8*j+8]-bordes[8*j])*125UL;
    int k=j;
    while (k && muestras[k-1]>valor) { muestras[k]=muestras[k-1]; --k; }
    muestras[k]=valor;
  }
  return muestras[9];
}

static bool configurar(int width, int mhz) {
  if (iniciado) {
    esp_camera_deinit();
    iniciado=false;
    delay(120);
  }
  raw=(width!=320);
  manual=false;
  ancho=width;
  reloj=mhz;
  camera_config_t c={};
  c.ledc_channel=LEDC_CHANNEL_0; c.ledc_timer=LEDC_TIMER_0;
  c.pin_d0=5; c.pin_d1=18; c.pin_d2=19; c.pin_d3=21;
  c.pin_d4=36; c.pin_d5=39; c.pin_d6=34; c.pin_d7=35;
  c.pin_xclk=0; c.pin_pclk=22; c.pin_vsync=25; c.pin_href=23;
  c.pin_sccb_sda=26; c.pin_sccb_scl=27; c.pin_pwdn=32; c.pin_reset=-1;
  c.xclk_freq_hz=mhz*1000000;
  c.pixel_format=PIXFORMAT_RGB565;
  c.frame_size=width==1600 ? FRAMESIZE_UXGA : (width==800 ? FRAMESIZE_SVGA : FRAMESIZE_QVGA);
  c.jpeg_quality=12;
  c.fb_count=1;
  c.fb_location=psramFound() ? CAMERA_FB_IN_PSRAM : CAMERA_FB_IN_DRAM;
  c.grab_mode=CAMERA_GRAB_WHEN_EMPTY;
  if (esp_camera_init(&c)!=ESP_OK) return false;
  iniciado=true;
  auto s=esp_camera_sensor_get();
  if (!s || s->id.PID!=GC2145_PID || !poner(0xfe,0)) return false;
  if (raw && (reg(0x84)&31)!=0x17) return false;
  delay(650);
  linea_ns=medirLinea();
  return true;
}
static void identificar() {
  if (!iniciado) { Serial.println("\nSHIPCAM ERROR INIT"); return; }
  Serial.printf("\nSHIPCAM LISTA PID=0x2145 PSRAM=%d SENSOR=GC2145 FORMATO=%s\n",
      (int)psramFound(),raw?"BAYER8":"RGB565");
}
static void datos() {
  Serial.printf("\nSHIPCAM INFO ANCHO=%d MHZ=%d LINEA_NS=%u EXP=%d G=%d PRE=%d POST=%d AEC=%d AWB=%d R=%d V=%d B=%d FMT=%d SUB=%d SYNC=%d\n",
    ancho,reloj,(unsigned)linea_ns,exposicion(),reg(0xb0),reg(0xb1),reg(0xb2),reg(0xb6)&1,(reg(0x82)>>1)&1,reg(0xb3),reg(0xb4),reg(0xb5),reg(0x84),reg(0x99),reg(0x86));
}
static bool fijar(int exp,int g) {
  if (!poner(0xfe,0)||!poner(0xb6,0,1)||!poner(0x82,0,2)) return false;
  manual=true;
  delay(80);
  if (!poner(3,exp>>8,31)||!poner(4,exp&255)||
      !poner(0xb0,g)||!poner(0xb1,0x20)||!poner(0xb2,0x40)) return false;
  delay(350);
  return (reg(0xb6)&1)==0 && !(reg(0x82)&2) && exposicion()==exp &&
     reg(0xb0)==g && reg(0xb1)==0x20 && reg(0xb2)==0x40;
}
static uint32_t huella(const uint8_t* d, size_t n) {
  uint32_t v=2166136261UL;
  for (size_t i=0;i<n;i++) v=(v^d[i])*16777619UL;
  return v;
}
static camera_fb_t* siguiente() {
  for(int i=0;i<3;i++){
    auto f=esp_camera_fb_get();
    if(!f) return nullptr;
    if (i==2) return f;
    esp_camera_fb_return(f);
  }
  return nullptr;
}
static void captura(bool medir,int velocidad) {
  auto f=siguiente();
  if(!f) {Serial.println("\nSHIPCAM ERROR CAPTURA");return;}
  const unsigned w=f->width,h=f->height;
  if (w!=(unsigned)ancho || f->len!=w*h*(raw?1:2)) {
    Serial.printf("\nSHIPCAM ERROR LONGITUD %u %u %u\n",w,h,(unsigned)f->len);
    esp_camera_fb_return(f); return;
  }
  if(!raw) {
    uint8_t* jpg=nullptr;
    size_t n=0;
    bool ok=frame2jpg(f,88,&jpg,&n);
    esp_camera_fb_return(f);
    if (!ok||!jpg||!n) {free(jpg);Serial.println("\nSHIPCAM ERROR JPEG");return;}
    Serial.printf("\nSHIPCAM JPEG %u %u %u %08X\n",(unsigned)n,w,h,(unsigned)huella(jpg,n));
    Serial.write(jpg,n);Serial.flush();free(jpg);return;
  }
  uint8_t minimo=255,maximo=0;
  uint32_t suma=0,sat=0,par[4]={};
  for(unsigned i=0;i<f->len;i++){
    uint8_t v=f->buf[i];
    if(v<minimo) minimo=v;
    if(v>maximo) maximo=v;
    suma+=v; sat+=v==255; par[(i&1)+((i/w)%2)*2]+=v;
  }
  datos();
  Serial.printf("SHIPCAM MEDIDA N=%u MIN=%u MAX=%u SAT=%u SUMA=%u P0=%u P1=%u P2=%u P3=%u\n",
     (unsigned)f->len,minimo,maximo,(unsigned)sat,(unsigned)suma,(unsigned)par[0],(unsigned)par[1],(unsigned)par[2],(unsigned)par[3]);
  if(!medir) {
    Serial.printf("SHIPCAM BAYER %u %u %u %08X %d\n",(unsigned)f->len,w,h,(unsigned)huella(f->buf,f->len),velocidad);
    Serial.flush();delay(240);
    Serial.updateBaudRate(velocidad);
    for(size_t i=0;i<f->len;){
      const size_t n=min((size_t)4096,f->len-i);
      Serial.write(f->buf+i,n);i+=n;delay(1);
    }
    Serial.flush();delay(100);
    Serial.updateBaudRate(115200);
  }
  esp_camera_fb_return(f);
}
static void ejecutar() {
  if (!strcmp(orden,"HOLA")) {identificar();return;}
  int a=0,b=0; char extra;
  if (!strcmp(orden,"AUTO")) {
    const bool ok=(!iniciado||raw||manual)?configurar(320,20):true;
    Serial.println(ok?"\nSHIPCAM OK":"\nSHIPCAM ERROR INIT"); return;
  }
  if(!iniciado) {identificar();return;}
  if (!strcmp(orden,"INFO")) {datos();return;}
  if (sscanf(orden,"MODO %d %d %c",&a,&b,&extra)==2 && (a==1600||a==800||a==320) &&
      (b==10 || b==20 || b==8)) {
    if (!configurar(a,b)) {Serial.println("\nSHIPCAM ERROR MODO");return;}
    datos(); return;
  }
  if (sscanf(orden,"LINEAS %d %d %c",&a,&b,&extra)==2 && a>0 && a<=1200 && b>=16 && b<=255) {
    if(!fijar(a,b)){Serial.println("\nSHIPCAM ERROR AJUSTE");return;}
    datos();return;
  }
  if (!strcmp(orden,"FOTO") && !raw) {captura(false,115200);return;}
  if (!strcmp(orden,"MEDIR") && raw) {captura(true,115200);return;}
  if (sscanf(orden,"BAYER %d %c",&a,&extra)==1 && raw &&
     (a==921600||a==460800||a==230400||a==115200)) {captura(false,a);return;}
  Serial.println("\nSHIPCAM ERROR ORDEN");
}
void setup(){
  Serial.begin(115200);
  pinMode(4,OUTPUT);digitalWrite(4,LOW);
  configurar(320,20);
  identificar();
}
void loop(){
  while(Serial.available()){
    char c=Serial.read();
    if(c=='\r')continue;
    if(c=='\n'){orden[usados]=0;if(usados&&!larga)ejecutar();usados=0;larga=false;}
    else if(usados<sizeof(orden)-1)orden[usados++]=c;
    else larga=true;
  }
  delay(2);
}
