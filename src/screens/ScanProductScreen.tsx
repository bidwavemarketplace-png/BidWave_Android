import React, { useState } from "react";
import {
  Alert,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";
import { NativeStackScreenProps } from "@react-navigation/native-stack";
import * as ImagePicker from "expo-image-picker";
import { CameraView, useCameraPermissions } from "expo-camera";

import { Screen } from "../components/Screen";
import { useApp } from "../context/AppContext";
import { useTheme } from "../hooks/useTheme";
import { RootStackParamList } from "../types";

type Props = NativeStackScreenProps<RootStackParamList, "ScanProduct">;

export const ScanProductScreen = ({ navigation }: Props) => {
  const { colors } = useTheme();
  const { analyzeProduct } = useApp();
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [productName, setProductName] = useState("");
  const [barcode, setBarcode] = useState("");
  const [imageUrl, setImageUrl] = useState<string | undefined>();
  const [loading, setLoading] = useState(false);
  const [cameraOpen, setCameraOpen] = useState(false);

  const submit = async () => {
    const resolvedName = productName.trim() || (barcode ? `Barcode item ${barcode}` : "");

    if (!resolvedName) {
      Alert.alert("Missing product", "Add a product name, barcode, or photo first.");
      return;
    }

    try {
      setLoading(true);
      const analysis = await analyzeProduct({
        productName: resolvedName,
        barcode: barcode || undefined,
        imageUrl,
        source: barcode ? "barcode" : imageUrl ? "photo" : "manual",
      });
      navigation.replace("Analysis", { analysis });
    } catch (error) {
      if (error instanceof Error && error.message === "FREE_LIMIT_REACHED") {
        navigation.navigate("Premium");
        return;
      }

      Alert.alert("Scan failed", error instanceof Error ? error.message : "Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const pickImage = async () => {
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ImagePicker.MediaTypeOptions.Images,
      quality: 0.7,
    });

    if (!result.canceled) {
      setImageUrl(result.assets[0]?.uri);
    }
  };

  return (
    <Screen>
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, { color: colors.text }]}>Scan product</Text>
        <Text style={[styles.subtitle, { color: colors.mutedText }]}>
          Use camera, barcode input, or a photo from the library for fast analysis.
        </Text>

        <View style={[styles.card, { backgroundColor: colors.surface, borderColor: colors.border }]}>
          <TextInput
            placeholder="Product name"
            placeholderTextColor={colors.mutedText}
            style={[styles.input, { backgroundColor: colors.secondarySurface, color: colors.text }]}
            value={productName}
            onChangeText={setProductName}
          />
          <TextInput
            placeholder="Barcode"
            placeholderTextColor={colors.mutedText}
            style={[styles.input, { backgroundColor: colors.secondarySurface, color: colors.text }]}
            value={barcode}
            onChangeText={setBarcode}
            keyboardType="number-pad"
          />

          <View style={styles.actions}>
            <Pressable style={[styles.secondaryButton, { borderColor: colors.border }]} onPress={pickImage}>
              <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
                {imageUrl ? "Photo added" : "Choose photo"}
              </Text>
            </Pressable>
            <Pressable
              style={[styles.secondaryButton, { borderColor: colors.border }]}
              onPress={async () => {
                if (!cameraPermission?.granted) {
                  await requestCameraPermission();
                }
                setCameraOpen((current) => !current);
              }}
            >
              <Text style={[styles.secondaryButtonText, { color: colors.text }]}>
                {cameraOpen ? "Hide camera" : "Open camera"}
              </Text>
            </Pressable>
          </View>

          {cameraOpen ? (
            <CameraView
              style={styles.camera}
              barcodeScannerSettings={{
                barcodeTypes: ["ean13", "ean8", "upc_a", "upc_e", "code128", "code39"],
              }}
              onBarcodeScanned={(event) => {
                setBarcode(event.data);
                setCameraOpen(false);
              }}
            />
          ) : null}

          <Pressable style={[styles.primaryButton, { backgroundColor: colors.primary }]} onPress={submit}>
            <Text style={styles.primaryButtonText}>{loading ? "Analyzing..." : "Analyze product"}</Text>
          </Pressable>
        </View>
      </ScrollView>
    </Screen>
  );
};

const styles = StyleSheet.create({
  content: {
    padding: 20,
    gap: 12,
  },
  title: {
    fontSize: 30,
    fontWeight: "800",
  },
  subtitle: {
    fontSize: 14,
    lineHeight: 20,
    marginBottom: 8,
  },
  card: {
    borderWidth: 1,
    borderRadius: 24,
    padding: 18,
    gap: 14,
  },
  input: {
    minHeight: 54,
    borderRadius: 16,
    paddingHorizontal: 16,
    fontSize: 16,
  },
  actions: {
    flexDirection: "row",
    gap: 12,
  },
  secondaryButton: {
    flex: 1,
    minHeight: 50,
    justifyContent: "center",
    alignItems: "center",
    borderWidth: 1,
    borderRadius: 16,
  },
  secondaryButtonText: {
    fontWeight: "700",
  },
  camera: {
    width: "100%",
    height: 280,
    borderRadius: 20,
    overflow: "hidden",
  },
  primaryButton: {
    minHeight: 54,
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 18,
  },
  primaryButtonText: {
    color: "#FFFFFF",
    fontSize: 16,
    fontWeight: "700",
  },
});
