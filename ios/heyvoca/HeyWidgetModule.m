#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(HeyWidget, NSObject)

RCT_EXTERN_METHOD(update:(NSString *)json)
RCT_EXTERN_METHOD(status:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
RCT_EXTERN_METHOD(pin:(NSString *)size resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)

@end
