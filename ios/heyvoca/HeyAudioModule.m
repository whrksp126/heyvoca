#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(HeyAudio, NSObject)

RCT_EXTERN_METHOD(preload:(NSArray *)items resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(sfx:(NSString *)key gain:(double)gain rate:(double)rate delay:(double)delay)
RCT_EXTERN_METHOD(bgmStart:(NSString *)key gain:(double)gain)
RCT_EXTERN_METHOD(bgmStop)
RCT_EXTERN_METHOD(tts:(NSString *)id key:(NSString *)key data:(NSString *)data rate:(double)rate resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(ttsEnd:(NSString *)id resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(ttsStop)

@end
