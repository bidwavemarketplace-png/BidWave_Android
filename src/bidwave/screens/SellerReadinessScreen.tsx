import DateTimePicker from "@react-native-community/datetimepicker";
import { Picker } from "@react-native-picker/picker";
import React, { useMemo, useState } from "react";
import { Alert, Modal, Pressable, ScrollView, StyleSheet, Switch, Text, TextInput, View } from "react-native";
import { RouteProp, useNavigation, useRoute } from "@react-navigation/native";
import { NativeStackNavigationProp } from "@react-navigation/native-stack";
import { LinearGradient } from "expo-linear-gradient";

import { Screen } from "../components/Screen";
import { TransientNotice } from "../components/TransientNotice";
import { useApp } from "../context/AppContext";
import { useAuth } from "../context/AuthContext";
import { countryOptions, findCountryLabel } from "../data/countryOptions";
import { RootStackParamList, SellerType } from "../types";

const sellerTypes: SellerType[] = ["non_trader", "trader"];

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

export const SellerReadinessScreen = () => {
  const navigation = useNavigation<NativeStackNavigationProp<RootStackParamList>>();
  const route = useRoute<RouteProp<RootStackParamList, "SellerReadiness">>();
  const { t, saveSellerReadiness, sellerReadiness } = useApp();
  const { profile } = useAuth();
  const prefill = useMemo(
    () => ({
      sellerType: sellerReadiness.sellerType ?? ("non_trader" as SellerType),
      fullName: sellerReadiness.fullName ?? profile?.fullName ?? "",
      dateOfBirth: sellerReadiness.dateOfBirth ?? profile?.dateOfBirth ?? "",
      line1: sellerReadiness.line1 ?? profile?.addressLine1 ?? "",
      city: sellerReadiness.city ?? profile?.city ?? "",
      postalCode: sellerReadiness.postalCode ?? profile?.postalCode ?? "",
      countryCode: sellerReadiness.countryCode ?? profile?.country ?? "",
      phone: sellerReadiness.phone ?? profile?.phone ?? "",
      businessName: sellerReadiness.businessName ?? "",
      companyId: sellerReadiness.companyId ?? "",
      vatId: sellerReadiness.vatId ?? ""
    }),
    [
      profile?.addressLine1,
      profile?.city,
      profile?.country,
      profile?.dateOfBirth,
      profile?.fullName,
      profile?.phone,
      profile?.postalCode,
      sellerReadiness.businessName,
      sellerReadiness.city,
      sellerReadiness.companyId,
      sellerReadiness.countryCode,
      sellerReadiness.dateOfBirth,
      sellerReadiness.fullName,
      sellerReadiness.line1,
      sellerReadiness.phone,
      sellerReadiness.postalCode,
      sellerReadiness.sellerType,
      sellerReadiness.vatId
    ]
  );
  const [sellerType, setSellerType] = useState<SellerType>(prefill.sellerType);
  const [fullName, setFullName] = useState(prefill.fullName);
  const [dateOfBirth, setDateOfBirth] = useState(prefill.dateOfBirth);
  const [line1, setLine1] = useState(prefill.line1);
  const [city, setCity] = useState(prefill.city);
  const [postalCode, setPostalCode] = useState(prefill.postalCode);
  const [countryCode, setCountryCode] = useState(prefill.countryCode);
  const [phone, setPhone] = useState(prefill.phone);
  const [businessName, setBusinessName] = useState(prefill.businessName);
  const [companyId, setCompanyId] = useState(prefill.companyId);
  const [vatId, setVatId] = useState(prefill.vatId);
  const [acceptsFee, setAcceptsFee] = useState(Boolean(sellerReadiness.feeAcceptedAt));
  const [acceptsTerms, setAcceptsTerms] = useState(Boolean(sellerReadiness.sellerTermsAcceptedAt));
  const [saving, setSaving] = useState(false);
  const [showDatePicker, setShowDatePicker] = useState(false);
  const [showCountryPicker, setShowCountryPicker] = useState(false);
  const [draftDate, setDraftDate] = useState(() => parseStoredDate(prefill.dateOfBirth));
  const [draftCountryCode, setDraftCountryCode] = useState(prefill.countryCode || countryOptions[0].code);
  const [notice, setNotice] = useState("");
  const submitLabel = sellerReadiness.ready ? t("sellerReadinessUpdate") : t("sellerReadinessSave");

  const submit = async () => {
    if (!fullName.trim() || !dateOfBirth.trim() || !line1.trim() || !city.trim() || !postalCode.trim() || !countryCode.trim() || !phone.trim()) {
      Alert.alert(t("missingFieldsTitle"), t("sellerReadinessMissingBody"));
      return;
    }

    if (sellerType === "trader" && !businessName.trim()) {
      Alert.alert(t("missingFieldsTitle"), t("sellerReadinessTraderBody"));
      return;
    }

    if (!acceptsFee || !acceptsTerms) {
      Alert.alert(t("sellerReadinessConsentTitle"), t("sellerReadinessConsentBody"));
      return;
    }

    try {
      setSaving(true);
      await saveSellerReadiness({
        sellerType,
        fullName: fullName.trim(),
        dateOfBirth: dateOfBirth.trim(),
        line1: line1.trim(),
        city: city.trim(),
        postalCode: postalCode.trim(),
        countryCode: countryCode.trim(),
        phone: phone.trim(),
        businessName: businessName.trim(),
        companyId: companyId.trim(),
        vatId: vatId.trim(),
        acceptsSellerFee: acceptsFee,
        acceptsSellerTerms: acceptsTerms
      });
      setNotice(t("sellerReadinessSaved"));
      setTimeout(() => {
        setNotice("");
        if (route.params?.nextStep === "bid") {
          navigation.replace("BidReadiness", { nextStep: "done" });
          return;
        }

        navigation.goBack();
      }, 1000);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content} showsVerticalScrollIndicator={false}>
        <LinearGradient colors={["#090612", "#17112B", "#1C7CFF"]} style={styles.hero}>
          <Text style={styles.heroEyebrow}>{t("sellerReadiness")}</Text>
          <Text style={styles.heroTitle}>{t("sellerReadinessTitle")}</Text>
          <Text style={styles.heroSubtitle}>{t("sellerReadinessSubtitle")}</Text>
        </LinearGradient>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("sellerType")}</Text>
          <View style={styles.typeRow}>
            {sellerTypes.map((item) => {
              const active = item === sellerType;
              return (
                <Pressable key={item} style={[styles.typePill, active ? styles.typePillActive : null]} onPress={() => setSellerType(item)}>
                  <Text style={[styles.typeText, active ? styles.typeTextActive : null]}>
                    {item === "trader" ? t("sellerTypeTrader") : t("sellerTypeNonTrader")}
                  </Text>
                </Pressable>
              );
            })}
          </View>
          <Text style={styles.helper}>{t("sellerTypeBody")}</Text>
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("sellerIdentity")}</Text>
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
          <TextInput value={phone} onChangeText={setPhone} placeholder={t("phone")} style={styles.input} />
        </View>

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("sellerAddress")}</Text>
          <TextInput value={line1} onChangeText={setLine1} placeholder={t("addressLine1")} style={styles.input} />
          <View style={styles.row}>
            <TextInput value={city} onChangeText={setCity} placeholder={t("city")} style={[styles.input, styles.flex]} />
            <TextInput value={postalCode} onChangeText={setPostalCode} placeholder={t("postalCode")} style={[styles.input, styles.flex]} />
          </View>
          <Pressable
            style={[styles.input, styles.pressableField]}
            onPress={() => {
              setDraftCountryCode(countryCode || countryOptions[0].code);
              setShowCountryPicker(true);
            }}
          >
            <Text style={countryCode ? styles.fieldValue : styles.fieldPlaceholder}>
              {countryCode ? findCountryLabel(countryCode) : t("country")}
            </Text>
          </Pressable>
        </View>

        {sellerType === "trader" ? (
          <View style={styles.card}>
            <Text style={styles.sectionTitle}>{t("sellerBusiness")}</Text>
            <TextInput value={businessName} onChangeText={setBusinessName} placeholder={t("businessName")} style={styles.input} />
            <TextInput value={companyId} onChangeText={setCompanyId} placeholder={t("companyId")} style={styles.input} />
            <TextInput value={vatId} onChangeText={setVatId} placeholder={t("vatId")} style={styles.input} />
          </View>
        ) : null}

        <View style={styles.card}>
          <Text style={styles.sectionTitle}>{t("sellerFeeTitle")}</Text>
          <Text style={styles.helper}>{t("sellerFeeBody")}</Text>
          <View style={styles.toggleRow}>
            <View style={styles.toggleCopy}>
              <Text style={styles.toggleTitle}>{t("sellerFeeAccept")}</Text>
              <Text style={styles.toggleBody}>{t("sellerFeeAcceptBody")}</Text>
            </View>
            <Switch value={acceptsFee} onValueChange={setAcceptsFee} />
          </View>
          <View style={styles.toggleRow}>
            <View style={styles.toggleCopy}>
              <Text style={styles.toggleTitle}>{t("sellerTermsAccept")}</Text>
              <Text style={styles.toggleBody}>{t("sellerTermsAcceptBody")}</Text>
            </View>
            <Switch value={acceptsTerms} onValueChange={setAcceptsTerms} />
          </View>
        </View>

        <View style={styles.legalRow}>
          <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "sellerTerms" })}>
            <Text style={styles.legalLink}>{t("legalSellerTerms")}</Text>
          </Pressable>
          <Text style={styles.legalDivider}>•</Text>
          <Pressable onPress={() => navigation.navigate("LegalDocument", { document: "terms" })}>
            <Text style={styles.legalLink}>{t("legalTerms")}</Text>
          </Pressable>
        </View>

        <Pressable style={styles.cta} onPress={submit} disabled={saving}>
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
    minHeight: 46,
    borderRadius: 16,
    backgroundColor: "#21163A",
    alignItems: "center",
    justifyContent: "center"
  },
  typePillActive: {
    backgroundColor: "#62D8FF"
  },
  typeText: {
    color: "#FFFFFF",
    fontSize: 14,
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
  legalRow: {
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 8
  },
  legalLink: {
    color: "#62D8FF",
    fontSize: 14,
    fontWeight: "700"
  },
  legalDivider: {
    color: "#8079A8"
  },
  cta: {
    minHeight: 52,
    borderRadius: 18,
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#62D8FF"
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
