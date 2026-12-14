import { axiosClient } from "../../api/axios";

export const PushApi = {
  getVapidPublicKey() {
    return axiosClient.get("/push/vapid-public-key");
  },
  subscribe(subscriptionJson) {
    return axiosClient.post("/push/subscribe", {
      endpoint: subscriptionJson.endpoint,
      keys: {
        p256dh: subscriptionJson.keys?.p256dh,
        auth: subscriptionJson.keys?.auth,
      },
      content_encoding: "aes128gcm",
    });
  },
  unsubscribe(endpoint) {
    return axiosClient.delete("/push/unsubscribe", {
      data: { endpoint },
    });
  },
  getStudentReminder() {
    return axiosClient.get("/eleve/info-session-reminder");
  },
};

export default PushApi;
