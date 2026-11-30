import { stopSpeech } from "./src/services/speech";
import React, { useEffect } from "react";
import { View, Pressable, ActivityIndicator, AppState } from "react-native";
import { NavigationContainer, DefaultTheme } from "@react-navigation/native";
import { createNativeStackNavigator } from "@react-navigation/native-stack";
import { createBottomTabNavigator } from "@react-navigation/bottom-tabs";
import { SafeAreaProvider, SafeAreaView } from "react-native-safe-area-context";
import { StatusBar } from "expo-status-bar";
import { useFonts } from "expo-font";

import {
  House,
  GraduationCap,
  BookOpen,
  ClipboardList,
  ChartNoAxesColumn,
  UserRound,
} from "lucide-react-native";
import { Provider, useBonjour } from "./src/state";
import {
  Home,
  Learn,
  Practice,
  Exams,
  Progress,
  Lesson,
  Quiz,
  Skill,
  Settings,
  Onboarding,
} from "./src/screens";
import { c, T, Button } from "./src/ui/theme";
const Stack = createNativeStackNavigator(),
  Tabs = createBottomTabNavigator();
function TabScreens() {
  return (
    <Tabs.Navigator
      screenOptions={({ navigation }) => ({
        headerTitle: () => (
          <T
            style={{
              fontFamily: "Manrope_800ExtraBold",
              fontSize: 29,
              letterSpacing: -1.6,
              lineHeight: 38,
            }}
          >
            bonjour<T style={{ color: c.dot, fontSize: 29 }}>.</T>
          </T>
        ),
        headerStyle: { backgroundColor: c.bg },
        headerShadowVisible: false,
        headerRight: () => (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="My study plan and settings"
            onPress={() => navigation.navigate("Settings")}
            style={{ padding: 14 }}
          >
            <UserRound size={23} color={c.green} />
          </Pressable>
        ),
        tabBarActiveTintColor: c.green,
        tabBarInactiveTintColor: c.inactive,
        tabBarStyle: {
          backgroundColor: c.surface,
          borderTopColor: c.navBorder,
        },
        tabBarLabelStyle: { fontFamily: "DMSans_700Bold", fontSize: 12 },
        tabBarHideOnKeyboard: true,
      })}
    >
      {[
        [Home, "Home", House],
        [Learn, "Learn", GraduationCap],
        [Practice, "Practice", BookOpen],
        [Exams, "Exams", ClipboardList],
        [Progress, "Progress", ChartNoAxesColumn],
      ].map(([component, name, Icon]: any) => (
        <Tabs.Screen
          key={name}
          name={name}
          component={component}
          options={{
            tabBarIcon: ({ focused, color }) => (
              <View
                style={{
                  backgroundColor: focused ? c.selected : "transparent",
                  width: 56,
                  height: 30,
                  borderRadius: 16,
                  alignItems: "center",
                  justifyContent: "center",
                }}
              >
                <Icon
                  color={color}
                  size={23}
                  strokeWidth={1.8}
                  accessible={false}
                />
              </View>
            ),
          }}
        />
      ))}
    </Tabs.Navigator>
  );
}
function Welcome(props: any) {
  return (
    <SafeAreaView style={{ flex: 1, backgroundColor: c.onboard }}>
      <Onboarding {...props} />
    </SafeAreaView>
  );
}
function Root() {
  useEffect(() => {
    const sub = AppState.addEventListener("change", (state) => {
      if (state !== "active") stopSpeech();
    });
    return () => sub.remove();
  }, []);
  const { state, ready, error, retry, recover } = useBonjour();
  if (!ready)
    return (
      <SafeAreaView
        style={{
          flex: 1,
          padding: 24,
          justifyContent: "center",
          backgroundColor: c.bg,
        }}
      >
        {error ? (
          <>
            <T>{error}</T>
            <Button title="Retry reading saved progress" onPress={retry} />
            <Button
              secondary
              title="Reset unreadable local data"
              onPress={recover}
            />
          </>
        ) : (
          <ActivityIndicator color={c.green} />
        )}
      </SafeAreaView>
    );
  return (
    <View style={{ flex: 1 }}>
      {error && (
        <SafeAreaView
          edges={["top"]}
          style={{ backgroundColor: c.wrong, padding: 12 }}
        >
          <T>{error}</T>
          <Button title="Retry saving" onPress={retry} />
        </SafeAreaView>
      )}
      <NavigationContainer
        theme={{
          ...DefaultTheme,
          colors: {
            ...DefaultTheme.colors,
            background: c.bg,
            card: c.surface,
            text: c.ink,
            primary: c.green,
            border: c.border,
          },
        }}
      >
        <Stack.Navigator
          screenOptions={{
            headerTintColor: c.green,
            headerStyle: { backgroundColor: c.bg },
            headerShadowVisible: false,
            headerTitleStyle: { fontFamily: "Manrope_700Bold" },
            contentStyle: { backgroundColor: c.bg },
          }}
        >
          {!state.profile ? (
            <Stack.Screen
              name="Welcome"
              component={Welcome}
              options={{ headerShown: false }}
            />
          ) : (
            <>
              <Stack.Screen
                name="Tabs"
                component={TabScreens}
                options={{ headerShown: false }}
              />
              <Stack.Screen
                name="Lesson"
                component={Lesson}
                options={{ title: "Learn" }}
              />
              <Stack.Screen
                name="Quiz"
                component={Quiz}
                options={{ title: "Module practice" }}
              />
              <Stack.Screen
                name="Skill"
                component={Skill}
                options={({ route }: any) => ({ title: route.params.skill })}
              />
              <Stack.Screen
                name="Settings"
                component={Settings}
                options={{ title: "Settings" }}
              />
              <Stack.Screen
                name="Onboarding"
                component={Onboarding}
                options={{ title: "Edit study plan" }}
              />
            </>
          )}
        </Stack.Navigator>
      </NavigationContainer>
    </View>
  );
}
export default function App() {
  const [fonts, error] = useFonts({
    Manrope_700Bold: require("./assets/fonts/Manrope_700Bold.ttf"),
    Manrope_800ExtraBold: require("./assets/fonts/Manrope_800ExtraBold.ttf"),
    DMSans_400Regular: require("./assets/fonts/DMSans_400Regular.ttf"),
    DMSans_700Bold: require("./assets/fonts/DMSans_700Bold.ttf"),
  });
  if (!fonts && !error)
    return (
      <View
        style={{ flex: 1, backgroundColor: c.bg, justifyContent: "center" }}
      >
        <ActivityIndicator color={c.green} />
      </View>
    );
  return (
    <SafeAreaProvider>
      <StatusBar style="dark" />
      <Provider>
        <Root />
      </Provider>
    </SafeAreaProvider>
  );
}
