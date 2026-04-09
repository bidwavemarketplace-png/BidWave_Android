import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
import React, { useEffect, useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";

import { Screen } from "../components/Screen";
import { TransientNotice } from "../components/TransientNotice";
import { useApp } from "../context/AppContext";
import { findShippingLabel, normalizeCardSummary, shippingOptions } from "../data/bidReadinessOptions";
import { useAuth } from "../context/AuthContext";
import { countryOptions, findCountryLabel } from "../data/countryOptions";
import { RootStackParamList } from "../types";

const parseStoredDate = (value: string) => {
  const [day, month, year] = value.split("-").map((item) => Number(item));
  if (!day || !month || !year) {
    return new Date();
  }

  const parsed = new Date(year, month - 1, day);
  return Number.isNaN(parsed.getTime()) ? new Date() : parsed;
};

const formatDate = (date: Date) => {
  const day = `${date.getDate()}`.padStart(2, "0");
  const month = `${date.getMonth() + 1}`.padStart(2, "0");
  const year = `${date.getFullYear()}`;
  return `${day}-${month}-${year}`;
};

export const BidReadinessScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "BidReadiness">>();
  const { t, saveBidReadiness, bidReadiness } = useApp();
  const { profile } = useAuth();
  const prefill = useMemo(
    () => ({
      fullName: bidReadiness.fullName ?? profile?.fullName ?? "",
      dateOfBirth: bidReadiness.dateOfBirth ?? profile?.dateOfBirth ?? "",
      line1: bidReadiness.line1 ?? profile?.addressLine1 ?? "",
      city: bidReadiness.city ?? profile?.city ?? "",
      postalCode: bidReadiness.postalCode ?? profile?.postalCode ?? "",
      countryCode: bidReadiness.countryCode ?? profile?.country ?? "",
      phone: bidReadiness.phone ?? profile?.phone ?? ""
    }),
    [bidReadiness.city, bidReadiness.countryCode, bidReadiness.dateOfBirth, bidReadiness.fullName, bidReadiness.line1, bidReadiness.phone, bidReadiness.postalCode, profile?.addressLine1, profile?.city, profile?.country, profile?.dateOfBirth, profile?.fullName, profile?.phone, profile?.postalCode]
  );
  const [fullName, setFullName] = useState(prefill.fullName);
  const [dateOfBirth, setDateOfBirth] = useState(prefill.dateOfBirth);
  const [line1, setLine1] = useState(prefill.line1);
  const [city, setCity] = useState(prefill.city);
  const [postalCode, setPostalCode] = useState(prefill.postalCode);
  const [countryCode, setCountryCode] = useState(prefill.countryCode);
  const [phone, setPhone] = useState(prefill.phone);
  const [shippingMethod, setShippingMethod] = useState(bidReadiness.defaultShippingMethodId ?? shippingOptions[0].id);
  const [shippingProvider, setShippingProvider] = useState<"packeta" | "balikovna">(
    bidReadiness.shippingProvider ?? "packeta"
  );
  const [pickupPointId, setPickupPointId] = useState(bidReadiness.pickupPointId ?? "");
  const [pickupPointLabel, setPickupPointLabel] = useState(bidReadiness.pickupPointLabel ?? "");
  const [shippingPrice, setShippingPrice] = useState(
    bidReadiness.shippingPrice ? `${bidReadiness.shippingPrice}` : "4"
  );
  const [cardToken, setCardToken] = useState(bidReadiness.cardSummary ?? bidReadiness.defaultPaymentMethodId ?? "");
  const [acceptsInstant, setAcceptsInstant] = useState(true);
  const [acceptsShipping, setAcceptsShipping] = useState(true);
  const [saving, setSaving] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [showShippingPicker, setShowShippingPicker] = useState(false);
  const [draftDate, setDraftDate] = useState(() => parseStoredDate(prefill.dateOfBirth));
  const [draftCountryCode, setDraftCountryCode] = useState(prefill.countryCode || countryOptions[0].code);
  const [draftShippingMethod, setDraftShippingMethod] = useState(shippingMethod || shippingOptions[0].id);
  const [notice, setNotice] = useState("");
  const submitLabel = bidReadiness.ready ? t("bidReadinessUpdate") : t("bidReadinessSave");

  useEffect(() => {
    setFullName(prefill.fullName);
    setDateOfBirth(prefill.dateOfBirth);
    setLine1(prefill.line1);
    setCity(prefill.city);
    setPostalCode(prefill.postalCode);
    setCountryCode(prefill.countryCode);
    setPhone(prefill.phone);
    setDraftDate(parseStoredDate(prefill.dateOfBirth));
    setDraftCountryCode(prefill.countryCode || countryOptions[0].code);
  }, [
    prefill.city,
    prefill.countryCode,
    prefill.dateOfBirth,
    prefill.fullName,
    prefill.line1,
    prefill.phone,
    prefill.postalCode
  ]);

  useEffect(() => {
    if (bidReadiness.defaultShippingMethodId) {
      setShippingMethod(bidReadiness.defaultShippingMethodId);
      setDraftShippingMethod(bidReadiness.defaultShippingMethodId);
    }
    if (bidReadiness.cardSummary || bidReadiness.defaultPaymentMethodId) {
      setCardToken(bidReadiness.cardSummary ?? bidReadiness.defaultPaymentMethodId ?? "");
    }
    if (bidReadiness.shippingProvider) {
      setShippingProvider(bidReadiness.shippingProvider);
    }
    if (bidReadiness.pickupPointId) {
      setPickupPointId(bidReadiness.pickupPointId);
    }
    if (bidReadiness.pickupPointLabel) {
      setPickupPointLabel(bidReadiness.pickupPointLabel);
    }
    if (typeof bidReadiness.shippingPrice === "number") {
      setShippingPrice(`${bidReadiness.shippingPrice}`);
    }
    if (bidReadiness.ready) {
      setAcceptsInstant(true);
      setAcceptsShipping(true);
    }
  }, [bidReadiness.cardSummary, bidReadiness.defaultPaymentMethodId, bidReadiness.defaultShippingMethodId, bidReadiness.ready]);

  const finish = () => {
    if (route.params?.nextStep === "seller") {
      navigation.replace("SellerReadiness", { nextStep: "done" });
      return;
    }

    navigation.goBack();
  };

  const submit = async () => {
    const cardSummary = normalizeCardSummary(cardToken);
    const parsedShippingPrice = Number.parseFloat(shippingPrice.replace(",", "."));

    if (!fullName.trim() || !dateOfBirth.trim() || !line1.trim() || !city.trim() || !postalCode.trim() || !cardSummary) {
      Alert.alert(t("missingFieldsTitle"), t("missingFieldsBody"));
      return;
    }

    if (!pickupPointId.trim() || !pickupPointLabel.trim() || !Number.isFinite(parsedShippingPrice)) {
      Alert.alert(t("missingFieldsTitle"), t("missingFieldsBody"));
      return;
    }

    if (!acceptsInstant || !acceptsShipping) {
      Alert.alert(t("bidReadinessConsentTitle"), t("bidReadinessConsentBody"));
      return;
    }

    try {
      setSaving(true);
      await saveBidReadiness({
        fullName: fullName.trim(),
        dateOfBirth: dateOfBirth.trim(),
        line1: line1.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        countryCode: countryCode.trim(),
        phone: phone.trim(),
        defaultShippingMethodId: shippingMethod.trim(),
        paymentMethodToken: cardSummary,
        acceptsInstantLotCharges: acceptsInstant,
        acceptsGroupedShippingCharges: acceptsShipping,
        shippingProvider,
        pickupPointId: pickupPointId.trim(),
        pickupPointLabel: pickupPointLabel.trim(),
        shippingPrice: parsedShippingPrice
      });
      setNotice(t("bidReadinessSaved"));
      setTimeout(() => {
        setNotice("");
        finish();
      }, 1000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#090612", "#17112B", "#1C7CFF"]} style={styles.hero}>
          <Text style={styles.heroEyebrow}>{t("bidReadiness")}</Text>
          <Text style={styles.heroTitle}>{t("bidReadinessTitle")}</Text>
          <Text style={styles.heroSubtitle}>{t("bidReadinessSubtitle")}</Text>
        </LinearGradient>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("bidReadinessAddress")}</Text>
          <TextInput value={fullName} onChangeText={setFullName} placeholder={t("fullName")} style={styles.input} />
          <Pressable
            style={[styles.input, styles.pressableField]}
            onPress={() => {
              setDraftDate(parseStoredDate(dateOfBirth));
              setShowDatePicker(true);
            }}
          >
            <Text style={dateOfBirth ? styles.fieldValue : styles.fieldPlaceholder}>
              {dateOfBirth || t("dateOfBirthPlaceholder")}
            </Text>
          </Pressable>
          <TextInput value={line1} onChangeText={setLine1} placeholder={t("addressLine1")} style={styles.input} />
          <View style={styles.row}>
            <TextInput value={city} onChangeText={setCity} placeholder={t("city")} style={[styles.input, styles.flex]} />
            <TextInput
              value={postalCode}
              onChangeText={setPostalCode}
              placeholder={t("postalCode")}
              style={[styles.input, styles.flex]}
            />
          </View>
          <View style={styles.row}>
            <Pressable
              style={[styles.input, styles.flex, styles.pressableField]}
              onPress={() => {
                setDraftCountryCode(countryCode || countryOptions[0].code);
                setShowCountryPicker(true);
              }}
            >
              <Text style={countryCode ? styles.fieldValue : styles.fieldPlaceholder}>
                {countryCode ? findCountryLabel(countryCode) : t("country")}
              </Text>
            </Pressable>
            <TextInput value={phone} onChangeText={setPhone} placeholder={t("phone")} style={[styles.input, styles.flex]} />
          </View>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("bidReadinessShipping")}</Text>
          <Pressable
            style={[styles.input, styles.pressableField]}
            onPress={() => {
              setDraftShippingMethod(shippingMethod || shippingOptions[0].id);
              setShowShippingPicker(true);
            }}
          >
            <Text style={shippingMethod ? styles.fieldValue : styles.fieldPlaceholder}>
              {shippingMethod ? findShippingLabel(shippingMethod) : t("shippingMethod")}
            </Text>
          </Pressable>
          <Text style={styles.helper}>
            {shippingMethod ? `${findShippingLabel(shippingMethod)}. ${t("bidReadinessShippingHelper")}` : t("bidReadinessShippingHelper")}
          </Text>
          <View style={styles.typeRow}>
            {(["packeta", "balikovna"] as const).map((provider) => {
              const active = provider === shippingProvider;
              return (
                <Pressable
                  key={provider}
                  style={[styles.typePill, active ? styles.typePillActive : null]}
                  onPress={() => setShippingProvider(provider)}
                >
                  <Text style={[styles.typeText, active ? styles.typeTextActive : null]}>
                    {provider === "packeta" ? "Packeta" : "Balikovna"}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <TextInput
            value={pickupPointLabel}
            onChangeText={setPickupPointLabel}
            placeholder="Pickup point label"
            style={styles.input}
          />
          <TextInput
            value={pickupPointId}
            onChangeText={setPickupPointId}
            placeholder="Pickup point ID"
            style={styles.input}
          />
          <TextInput
            value={shippingPrice}
            onChangeText={setShippingPrice}
            placeholder="Shipping price"
            keyboardType="decimal-pad"
            style={styles.input}
          />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("bidReadinessPayment")}</Text>
          <TextInput
            value={cardToken}
            onChangeText={setCardToken}
            placeholder={t("savedCard")}
            style={styles.input}
          />
          <Text style={styles.helper}>
            {normalizeCardSummary(cardToken) ? `${t("bidReadinessCurrentCard")}: ${normalizeCardSummary(cardToken)}` : t("bidReadinessPaymentHelper")}
          </Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("bidReadinessConsent")}</Text>
          <View style={styles.toggleRow}>
            <View style={styles.toggleCopy}>
              <Text style={styles.toggleTitle}>{t("bidReadinessInstantToggle")}</Text>
              <Text style={styles.toggleBody}>{t("bidReadinessInstantBody")}</Text>
            </View>
            <Switch value={acceptsInstant} onValueChange={setAcceptsInstant} />
          </View>
          <View style={styles.toggleRow}>
            <View style={styles.toggleCopy}>
              <Text style={styles.toggleTitle}>{t("bidReadinessShippingToggle")}</Text>
              <Text style={styles.toggleBody}>{t("bidReadinessShippingBody")}</Text>
            </View>
            <Switch value={acceptsShipping} onValueChange={setAcceptsShipping} />
          </View>
        </View>

        <Text style={styles.legalCopy}>{t("legalBidNotice")}</Text>
        <View style={styles.legalRow}>
          <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "terms" })}>
            <Text style={styles.legalLink}>{t("legalTerms")}</Text>
          </Pressable>
          <Text style={styles.legalDivider}>•</Text>
          <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "privacy" })}>
            <Text style={styles.legalLink}>{t("legalPrivacy")}</Text>
          </Pressable>
        </View>

        <Pressable style={styles.cta} onPress={submit}>
          <Text style={styles.ctaText}>{saving ? t("pleaseWait") : submitLabel}</Text>
        </Pressable>
      </ScrollView>

      <Modal visible={showDatePicker} transparent animationType="slide" onRequestClose={() => setShowDatePicker(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <DateTimePicker value={draftDate} mode="date" display="spinner" onChange={(_event, nextValue) => nextValue && setDraftDate(nextValue)} />
            <Pressable
              style={styles.modalDoneButton}
              onPress={() => {
                setDateOfBirth(formatDate(draftDate));
                setShowDatePicker(false);
              }}
            >
              <Text style={styles.modalDoneText}>{t("done")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showShippingPicker} transparent animationType="slide" onRequestClose={() => setShowShippingPicker(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Picker selectedValue={draftShippingMethod} onValueChange={(value) => setDraftShippingMethod(String(value))}>
              {shippingOptions.map((option) => (
                <Picker.Item key={option.id} label={option.label} value={option.id} />
              ))}
            </Picker>
            <Pressable
              style={styles.modalDoneButton}
              onPress={() => {
                setShippingMethod(draftShippingMethod);
                setShowShippingPicker(false);
              }}
            >
              <Text style={styles.modalDoneText}>{t("done")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>

      <Modal visible={showCountryPicker} transparent animationType="slide" onRequestClose={() => setShowCountryPicker(false)}>
        <View style={styles.modalBackdrop}>
          <View style={styles.modalCard}>
            <Picker selectedValue={draftCountryCode} onValueChange={(value) => setDraftCountryCode(String(value))}>
              {countryOptions.map((option) => (
                <Picker.Item key={option.code} label={option.label} value={option.code} />
              ))}
            </Picker>
            <Pressable
              style={styles.modalDoneButton}
              onPress={() => {
                setCountryCode(draftCountryCode);
                setShowCountryPicker(false);
              }}
            >
              <Text style={styles.modalDoneText}>{t("done")}</Text>
            </Pressable>
          </View>
        </View>
      </Modal>
      <TransientNotice message={notice} />
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 16,
    gap: 14,
    paddingBottom: 120
  },
  hero: {
    borderRadius: 28,
    padding: 18,
    gap: 8
  },
  heroEyebrow: {
    color: "#8DF5FF",
    fontSize: 12,
    fontWeight: "800",
    textTransform: "uppercase",
    letterSpacing: 1.1
  },
  heroTitle: {
    color: "#FFFFFF",
    fontSize: 28,
    lineHeight: 30,
    fontWeight: "900"
  },
  heroSubtitle: {
    color: "#D7E2FF",
    fontSize: 14,
    lineHeight: 20
  },
  card: {
    borderRadius: 24,
    padding: 16,
    backgroundColor: "#17112B",
    gap: 10
  },
  sectionTitle: {
    color: "#FFFFFF",
    fontSize: 18,
    fontWeight: "800"
  },
  input: {
    minHeight: 48,
    borderRadius: 16,
    backgroundColor: "#21163A",
    color: "#FFFFFF",
    paddingHorizontal: 14
  },
  pressableField: {
    justifyContent: "center"
  },
  fieldValue: {
    color: "#FFFFFF",
    fontSize: 16
  },
  fieldPlaceholder: {
    color: "#8B84AD",
    fontSize: 16
  },
  row: {
    flexDirection: "row",
    gap: 10
  },
  flex: {
    flex: 1
  },
  helper: {
    color: "#B9B4DA",
    fontSize: 13,
    lineHeight: 18
  },
  typeRow: {
    flexDirection: "row",
    gap: 10
  },
  typePill: {
    flex: 1,
    minHeight: 42,
    borderRadius: 14,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#21163A"
  },
  typePillActive: {
    backgroundColor: "#1ED8FF"
  },
  typeText: {
    color: "#D7E2FF",
    fontSize: 13,
    fontWeight: "800"
  },
  typeTextActive: {
    color: "#07101F"
  },
  toggleRow: {
    flexDirection: "row",
    gap: 12,
    alignItems: "center",
    justifyContent: "space-between"
  },
  toggleCopy: {
    flex: 1,
    gap: 4
  },
  toggleTitle: {
    color: "#FFFFFF",
    fontSize: 14,
    fontWeight: "700"
  },
  toggleBody: {
    color: "#B9B4DA",
    fontSize: 12,
    lineHeight: 17
  },
  cta: {
    minHeight: 52,
    borderRadius: 18,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#1ED8FF"
  },
  legalCopy: {
    color: "#B9B4DA",
    fontSize: 13,
    lineHeight: 18,
    textAlign: "center"
  },
  legalRow: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 8
  },
  legalLink: {
    color: "#62F4EA",
    fontSize: 14,
    fontWeight: "700"
  },
  legalDivider: {
    color: "#B9B4DA",
    fontSize: 12
  },
  ctaText: {
    color: "#07101F",
    fontSize: 16,
    fontWeight: "900"
  },
  modalBackdrop: {
    flex: 1,
    justifyContent: "flex-end",
    backgroundColor: "rgba(6,4,14,0.55)"
  },
  modalCard: {
    borderTopLeftRadius: 28,
    borderTopRightRadius: 28,
    backgroundColor: "#17112B",
    padding: 16,
    paddingBottom: 28
  },
  modalDoneButton: {
    minHeight: 48,
    borderRadius: 16,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: "#62D8FF",
    marginTop: 10
  },
  modalDoneText: {
    color: "#07101F",
    fontSize: 16,
    fontWeight: "900"
  }
});
