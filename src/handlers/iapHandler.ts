import { Platform } from 'react-native';
import { appAsyncStore, getCookieFromAsyncStorage } from '../utils/asyncStorage';
import { getAppRequestHeaders } from '../utils/appMeta';

import { refreshAccessToken } from '../webutils/common';
import Config from 'react-native-config';
const BACK_URL = Config.BACK_URL;

import {
  initConnection,
  purchaseUpdatedListener,
  purchaseErrorListener,
  requestPurchase,
  fetchProducts,
  finishTransaction,
  type Purchase,
  type PurchaseError
} from 'react-native-iap';

// 전역 변수들
let isInitialized = false;
let currentWebViewRef: any = null;
let purchaseUpdateSubscription: any = null;
let purchaseErrorSubscription: any = null;

const requestTokenRefresh = (): Promise<boolean> => refreshAccessToken();

// 서버에 영수증 검증 요청
const verifyPurchaseWithServer = async (purchase: Purchase, retryCount = 0): Promise<{ success: boolean; data?: any; error?: string; needsRetry?: boolean }> => {
  try {




    // AsyncStorage에서 userAccessToken 쿠키 가져오기
    const accessToken = await getCookieFromAsyncStorage('userAccessToken');

    if (!accessToken) {
      throw new Error('액세스 토큰이 없습니다');
    }

    // 서버 API 엔드포인트 (실제 서버 주소로 변경 필요)
    const serverUrl = `${BACK_URL}/purchase/verify`;

    const receiptData = {
      // 기본 구매 정보
      productId: purchase.productId,
      quantity: purchase.quantity || 1,
      transactionId: purchase.id, // Android에서는 id 필드 사용
      transactionDate: purchase.transactionDate,
      platform: purchase.platform || Platform.OS,

      // 플랫폼별 영수증 데이터
      ...(Platform.OS === 'ios' ? {
        // iOS App Store 영수증 검증용 (JWS 형식)
        transactionReceipt: purchase.purchaseToken, // purchaseToken이 JWS 형식의 영수증
        originalTransactionId: purchase.transactionId || purchase.id, // 첫 결제시 transactionId와 같음
        bundleId: 'com.ghmate.heyvoca',
      } : {
        // Android Google Play 영수증 검증용
        purchaseToken: purchase.purchaseToken,
        packageName: (purchase as any).packageNameAndroid,
        orderId: purchase.id, // Android에서는 id가 orderId와 동일
        dataAndroid: (purchase as any).dataAndroid,
        signatureAndroid: (purchase as any).signatureAndroid,
      })
    };

    // bundleId: "com.ghmate.heyvoca"
    // originalTransactionId: undefined
    // platform: "ios"
    // productId: "com.heyvoca.gems_10"
    // quantity: 1
    // transactionDate: 1767105995853
    // transactionId: "0"
    // transactionReceipt: undefined

    const response = await fetch(serverUrl, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${accessToken}`,
        ...getAppRequestHeaders(),
      },
      body: JSON.stringify(receiptData),
    });

    // 401 에러 처리: 토큰 만료
    if (response.status === 401) {
      console.log('401 에러: 액세스 토큰 만료');

      // 재시도 횟수 체크 (최대 1번만 재시도)
      if (retryCount >= 1) {
        console.error('토큰 갱신 후에도 401 에러 발생');
        return {
          success: false,
          error: '인증 실패: 로그인이 필요합니다',
          needsRetry: false
        };
      }

      // 웹의 전역 함수로 토큰 갱신 요청
      console.log('웹에 토큰 갱신 요청...');
      const refreshSuccess = await requestTokenRefresh();

      if (!refreshSuccess) {
        console.error('토큰 갱신 실패');
        return {
          success: false,
          error: '토큰 갱신 실패',
          needsRetry: false
        };
      }

      // 갱신된 토큰으로 재시도
      console.log('토큰 갱신 완료, 재시도 중...');
      return verifyPurchaseWithServer(purchase, retryCount + 1);
    }

    if (response.ok) {
      const result = await response.json();
      console.log('서버 검증 성공:', result);
      return { success: true, data: result };
    } else {
      const errorData = await response.json().catch(() => ({ error: 'Unknown error' }));
      console.error('서버 검증 실패:', response.status, errorData);
      return {
        success: false,
        error: errorData.error || '서버 검증 실패',
        needsRetry: false
      };
    }
  } catch (error: any) {
    console.error('서버 검증 요청 실패:', error);
    return {
      success: false,
      error: error.message || '네트워크 오류',
      needsRetry: false
    };
  }
};

// 인앱결제 초기화
const initializeIAP = async (webViewRef: any) => {
  try {
    if (isInitialized) {
      return true;
    }

    currentWebViewRef = webViewRef;

    console.log('인앱 결제 초기화 중...');

    // IAP 연결 초기화
    await initConnection();
    console.log('인앱 결제 연결 성공!');

    // 구매 업데이트 리스너 설정
    purchaseUpdateSubscription = purchaseUpdatedListener(
      (purchase: Purchase) => {
        console.log(`구매 업데이트: ${purchase.productId}`);
        handlePurchaseUpdate(purchase);
      }
    );

    // 구매 에러 리스너 설정
    purchaseErrorSubscription = purchaseErrorListener(
      (error: PurchaseError) => {
        console.log(`구매 에러: ${error.message}`);
        handlePurchaseError(error);
      }
    );

    isInitialized = true;
    console.log('IAP 초기화 완료');

    return true;
  } catch (error: any) {
    console.error('IAP 초기화 에러:', error);
    return false;
  }
};

// 구매 업데이트 처리
const handlePurchaseUpdate = async (purchase: Purchase) => {
  try {
    console.log('구매 완료:', purchase.productId);



    // 1단계: 서버에서 영수증 검증
    console.log('서버 검증 시작...');
    const serverResult = await verifyPurchaseWithServer(purchase);

    if (!serverResult.success) {
      console.error('서버 검증 실패:', serverResult.error);

      // 서버 검증 실패 시 웹으로 에러 전송
      const errorData = {
        type: 'iap_purchase_error',
        data: {
          error: 'SERVER_VERIFICATION_FAILED',
          message: serverResult.error || '서버 검증 실패'
        }
      };

      if (currentWebViewRef?.current) {
        currentWebViewRef.current.postMessage(JSON.stringify(errorData));
      }
      return;
    }

    console.log('서버 검증 성공:', serverResult.data);

    // 2단계: 구매 완료 처리 (소모품)
    await finishTransaction({
      purchase: purchase,
      isConsumable: true,
    });
    console.log('구매 완료 처리 성공');


    // 3단계: 웹으로 성공 결과 전송 (서버 검증 결과 포함)
    const successData = {
      type: 'iap_purchase_success',
      data: {
        ...serverResult.data,
      }
    };

    if (currentWebViewRef?.current) {
      currentWebViewRef.current.postMessage(JSON.stringify(successData));
    }
    console.log('결제 성공 데이터 전송:', successData);

  } catch (error: any) {
    console.error('구매 완료 처리 실패:', error);

    // 웹으로 실패 결과 전송
    const errorData = {
      type: 'iap_purchase_error',
      data: {
        error: 'PURCHASE_PROCESSING_FAILED',
        message: error instanceof Error ? error.message : '알 수 없는 오류'
      }
    };

    if (currentWebViewRef?.current) {
      currentWebViewRef.current.postMessage(JSON.stringify(errorData));
    }
    console.log('결제 실패 데이터 전송:', errorData);
  }
};

// 구매 에러 처리
const handlePurchaseError = (error: PurchaseError) => {
  // 웹으로 에러 결과 전송
  const errorData = {
    type: 'iap_purchase_error',
    data: {
      error: error.code || 'PURCHASE_ERROR',
      message: error.message
    }
  };

  if (currentWebViewRef?.current) {
    currentWebViewRef.current.postMessage(JSON.stringify(errorData));
  }
  console.log('결제 에러 데이터 전송:', errorData);
};

export const executePurchase = async (itemId: string, webViewRef: any) => {
  console.log('executePurchase 시작');
  console.log('itemId:', itemId);

  try {
    // IAP 초기화 확인
    const initialized = await initializeIAP(webViewRef);
    if (!initialized) {
      throw new Error('인앱결제 초기화 실패');
    }

    // 웹에 '앱이 요청을 받았다'를 먼저 알린다 — iOS 는 requestPurchase 가 결제 창이 닫힐 때까지 끝나지 않아,
    // 끝난 뒤에 알리면 웹이 15초 뒤 '앱이 응답하지 않아요'로 잘못 끊었다(2026-12-22 TestFlight QA).
    webViewRef.current?.postMessage(JSON.stringify({ type: 'iap_purchase_started', data: { itemId } }));

    // 상품 정보를 먼저 불러 둔다 — StoreKit 이 상품을 모르면 결제 창이 뜨지 않고 멈출 수 있다.
    // 상품이 없으면(스토어 미등록·지역 문제) 바로 오류로 알린다.
    try {
      const found: any = await fetchProducts({ skus: [itemId], type: 'in-app' });
      if (Array.isArray(found) && found.length === 0) {
        throw Object.assign(new Error('스토어에서 상품을 찾지 못했어요. 잠시 뒤 다시 시도해 주세요.'), { code: 'PRODUCT_NOT_FOUND' });
      }
    } catch (e: any) {
      if (e?.code === 'PRODUCT_NOT_FOUND') throw e;
      console.log('fetchProducts 실패 — 결제 요청은 계속', e?.message);
    }

    console.log('requestPurchase 호출 시작');
    // 구매 요청
    await requestPurchase({
      request: {
        ios: {
          sku: itemId,
        },
        android: {
          skus: [itemId],
        },
      },
      type: 'in-app',
    });

    console.log('requestPurchase 호출 완료');

  } catch (error: any) {
    console.error('구매 실행 실패:', error);

    // 웹으로 실패 결과 전송
    webViewRef.current.postMessage(JSON.stringify({
      type: 'iap_purchase_error',
      data: {
        error: error.code || 'PURCHASE_FAILED',
        message: error.message
      }
    }));
    console.log('구매 실패 데이터 전송');
  }
};