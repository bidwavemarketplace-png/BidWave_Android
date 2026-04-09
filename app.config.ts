const appJson = require("./app.json");

export default () => {
  const expo = appJson.expo ?? {};
  const currentExtra = expo.extra ?? {};

  return {
    ...expo,
    extra: {
      ...currentExtra,
      apiBaseUrl: process.env.EXPO_PUBLIC_API_BASE_URL ?? currentExtra.apiBaseUrl ?? "http://10.0.0.70:4001"
    }
  };
};
