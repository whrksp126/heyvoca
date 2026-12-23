#import <React/RCTBridgeModule.h>

@interface RCT_EXTERN_MODULE(HeyOta, NSObject)
RCT_EXTERN_METHOD(confirm)
RCT_EXTERN_METHOD(reset)
RCT_EXTERN_METHOD(reload)
RCT_EXTERN_METHOD(install:(NSString *)manifest base:(NSString *)base resolver:(RCTPromiseResolveBlock)resolve rejecter:(RCTPromiseRejectBlock)reject)
@end
