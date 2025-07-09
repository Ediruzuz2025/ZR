import React, { useState, useEffect, useCallback, useMemo } from 'react';
import {
  View, Text, StyleSheet, ActivityIndicator,
  FlatList, RefreshControl, ScrollView, Dimensions, TouchableOpacity
} from 'react-native';
import { auth, db, functions } from '../../../firebase/config'; // Adjust path
import { doc, getDoc } from 'firebase/firestore';
import { Ionicons } from '@expo/vector-icons';
import { BarChart } from 'react-native-chart-kit';

const screenWidth = Dimensions.get("window").width;

// Helper to format currency (no changes needed)
const formatCurrency = (amountInCents) => {
  const amount = (amountInCents / 100).toFixed(2);
  const isNegative = amountInCents < 0;
  return `${isNegative ? '-' : ''}$${Math.abs(amount)}`;
};

// Component for individual transactions (no changes needed)
const TransactionItem = ({ item }) => {
  const isCredit = item.amount >= 0;
  const getIcon = () => {

    return { name: 'arrow-forward-circle', color: '#007bff' };
  };
  const icon = getIcon();

  return (
    <View style={styles.listItem}>
      <Ionicons name={icon.name} size={28} color={icon.color} style={styles.itemIcon} />
      <View style={styles.itemDetails}>
        <Text style={styles.itemDescription}>Transfer amount</Text>
        <Text style={styles.itemDate}>
          {new Date(item.arrivalDate).toLocaleDateString()}
        </Text>
      </View>
      <Text style={[styles.itemAmount, { color: isCredit ? '#28a745' : '#dc3545' }]}>
        {formatCurrency(item.amount)}
      </Text>
    </View>
  );
};

/**
 * A dedicated component to show when the user has not set up Stripe.
 */
const NoStripeAccount = ({ onSetupPress }) => (
  <View style={styles.centerContainer}>
    <Ionicons name="card-outline" size={60} color="#a9a9a9" style={{ marginBottom: 20 }} />
    <Text style={styles.noAccountTitle}>Payouts Not Set Up</Text>
    <Text style={styles.noAccountText}>
      Connect your bank account with Stripe to receive secure payments from your rides.
    </Text>
    <TouchableOpacity style={styles.setupButton} onPress={onSetupPress}>
      <Text style={styles.setupButtonText}>Setup Payouts Account</Text>
    </TouchableOpacity>
  </View>
);


export default function PayoutsDashboardScreen({ navigation }) {
  const [loading, setLoading] = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [dashboardData, setDashboardData] = useState(null);
  const [error, setError] = useState(null);
  const [weekOffset, setWeekOffset] = useState(0);
  const [hasStripeAccount, setHasStripeAccount] = useState(true); // New state to handle UI

  // useMemo for chart data (no changes needed)
  const barChartData = useMemo(() => {
    if (!dashboardData?.pastPayouts) {
      return { barChart: null, weekDisplay: '' };
    }
    const today = new Date();
    const dayOfWeek = today.getDay();
    const dateOffset = today.getDate() - dayOfWeek + (weekOffset * 7);
    const startOfWeek = new Date();
    startOfWeek.setDate(dateOffset);
    startOfWeek.setHours(0, 0, 0, 0);
    const endOfWeek = new Date(startOfWeek);
    endOfWeek.setDate(startOfWeek.getDate() + 6);
    endOfWeek.setHours(23, 59, 59, 999);
    const weeklyPayouts = dashboardData.pastPayouts.filter(p => {
        const arrivalDate = new Date(p.arrivalDate);
        return arrivalDate >= startOfWeek && arrivalDate <= endOfWeek;
    });
    const dailyTotals = weeklyPayouts.reduce((acc, payout) => {
        const dayIndex = new Date(payout.arrivalDate).getDay();
        acc[dayIndex] = (acc[dayIndex] || 0) + (payout.amount / 100);
        return acc;
    }, {});
    const daysOfWeek = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
    const processedDataset = {
        labels: daysOfWeek,
        datasets: [{ data: daysOfWeek.map((_, index) => dailyTotals[index] || 0) }]
    };
    const weekDisplay = `${startOfWeek.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})} - ${endOfWeek.toLocaleDateString('en-US', {month: 'short', day: 'numeric'})}`;
    return { barChart: processedDataset, weekDisplay };
  }, [dashboardData, weekOffset]);

  // Fetching logic now sets state instead of throwing an error for missing accounts
  const fetchPayoutsData = async () => {
    setError(null); // Reset error state on each fetch
    try {
      const uid = auth.currentUser?.uid;
      if (!uid) throw new Error("User not authenticated.");

      const userDoc = await getDoc(doc(db, 'users', uid));
      const stripeAccountId = userDoc.exists() ? userDoc.data()?.stripeAccountId : null;

      // Instead of throwing an error, we set state and exit the function.
      if (!stripeAccountId) {
        setHasStripeAccount(false);
        setLoading(false);
        setRefreshing(false);
        return;
      }

      // If we proceed, ensure hasStripeAccount is true
      setHasStripeAccount(true);

      const response = await fetch('https://us-central1-skiptheride.cloudfunctions.net/getPayoutsAndBalance', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ stripeAccountId }),
      });
      const result = await response.json();

      if (!response.ok) throw new Error(result.error || "Failed to fetch payout data.");
      setDashboardData(result);
    } catch (err) {
      console.error(err);
      setError(err.message);
    } finally {
      // These will run regardless of the outcome
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { fetchPayoutsData(); }, []);
  const onRefresh = useCallback(() => { setRefreshing(true); fetchPayoutsData(); }, []);

  // --- Render Logic ---
  if (loading) {
    return <View style={styles.centerContainer}><ActivityIndicator size="large" color="#000" /></View>;
  }

  // Render the setup screen if the user has no Stripe account.
  if (!hasStripeAccount) {
    return <NoStripeAccount onSetupPress={() => navigation.navigate('SetupPayoutsScreen')} />;
  }

  // Render an error message for actual fetch/network errors.
  if (error) {
    return (
      <View style={styles.centerContainer}>
        <Text style={styles.errorText}>An error occurred: {error}</Text>
        <TouchableOpacity style={styles.setupButton} onPress={onRefresh}>
          <Text style={styles.setupButtonText}>Try Again</Text>
        </TouchableOpacity>
      </View>
    );
  }

  const chartConfig = {
    backgroundGradientFrom: "#ffffff",
    backgroundGradientTo: "#ffffff",
    color: (opacity = 1) => `rgba(0, 123, 255, ${opacity})`,
    labelColor: (opacity = 1) => `rgba(0, 0, 0, ${opacity})`,
    propsForDots: { r: "6", strokeWidth: "2", stroke: "#ffa726" },
  };

  return (
    <ScrollView
      style={styles.container}
      refreshControl={<RefreshControl refreshing={refreshing} onRefresh={onRefresh} />}
    >
      {/* Balance Section */}
      <View style={styles.balanceContainer}>
        <View style={styles.balanceBox}>
          <Text style={styles.balanceLabel}>Available for Payout</Text>
          <Text style={styles.balanceAmount}>{formatCurrency(dashboardData?.availableBalance || 0)}</Text>
        </View>
        <View style={styles.balanceBox}>
          <Text style={styles.balanceLabel}>Pending</Text>
          <Text style={styles.balanceAmount}>{formatCurrency(dashboardData?.pendingBalance || 0)}</Text>
        </View>
      </View>

      {/* Weekly Payouts Bar Chart */}
      <View style={styles.chartSection}>
        <View style={styles.chartHeader}>
          <TouchableOpacity onPress={() => setWeekOffset(weekOffset - 1)} style={styles.arrowButton}>
            <Ionicons name="chevron-back" size={24} color="#007bff" />
          </TouchableOpacity>
          <View>
            <Text style={styles.sectionTitle}>Weekly Payouts</Text>
            <Text style={styles.dateRangeText}>{barChartData.weekDisplay}</Text>
          </View>
          <TouchableOpacity onPress={() => setWeekOffset(weekOffset + 1)} disabled={weekOffset >= 0} style={styles.arrowButton}>
            <Ionicons name="chevron-forward" size={24} color={weekOffset >= 0 ? '#ccc' : '#007bff'} />
          </TouchableOpacity>
        </View>
        <BarChart
          data={barChartData.barChart}
          width={screenWidth * 0.9}
          height={220}
          yAxisLabel="$"
          chartConfig={chartConfig}
          fromZero={true}
          style={{
            borderRadius: 8,
            marginLeft: -10
          }}
        />
      </View>

      {/* Transaction History List */}
      <Text style={styles.historyTitle}>Recent Transactions</Text>

      <FlatList
        data={dashboardData?.pastPayouts || []}
        renderItem={({ item }) => <TransactionItem item={item} />}
        keyExtractor={(item) => item.id}
        ListEmptyComponent={() => (
          <View style={styles.emptyListContainer}>
            <Text style={styles.emptyListText}>Your recent transactions will appear here.</Text>
          </View>
        )}
        scrollEnabled={false}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: { flex: 1, backgroundColor: '#f8f9fa' },
  centerContainer: { flex: 1, justifyContent: 'center', alignItems: 'center', padding: 20, },
  errorText: { color: 'red', fontSize: 16, textAlign: 'center', marginBottom: 20 },
  balanceContainer: { flexDirection: 'row', justifyContent: 'space-around', paddingHorizontal: 10, marginVertical: 20, },
  balanceBox: { backgroundColor: '#fff', borderRadius: 12, padding: 20, alignItems: 'center', width: '48%', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 3 },
  balanceLabel: { fontSize: 14, color: '#6c757d', marginBottom: 8 },
  balanceAmount: { fontSize: 24, fontWeight: 'bold', color: '#000' },
  chartSection: { marginBottom: 24, backgroundColor: '#ffffff', padding:20, alignItems: 'center', shadowColor: "#000", shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 5, },
  chartHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', width: '100%', paddingHorizontal: 10, marginBottom: 16, },
  arrowButton: { padding: 8 },
  sectionTitle: { fontSize: 20, fontWeight: '600', color: '#343a40', textAlign: 'center' },
  dateRangeText: { fontSize: 14, color: '#6c757d', textAlign: 'center', marginTop: 4, },
  historyTitle: { fontSize: 22, fontWeight: 'bold', paddingHorizontal: 20, marginTop: 10, marginBottom: 10, color: '#212529' },
  listItem: { backgroundColor: '#fff', flexDirection: 'row', alignItems: 'center', padding: 15,marginBottom: 10,},
  itemIcon: { marginRight: 15 },
  itemDetails: { flex: 1 },
  itemDescription: { fontSize: 16, fontWeight: '500' },
  itemDate: { fontSize: 14, color: '#6c757d' },
  itemAmount: { fontSize: 16, fontWeight: 'bold' },
  emptyListContainer: { alignItems: 'center', padding: 40, backgroundColor: '#fff', marginHorizontal: 20, borderRadius: 8, },
  emptyListText: { fontSize: 16, color: '#6c757d', textAlign: 'center' },
  // --- New Styles for NoStripeAccount component ---
  noAccountTitle: {
    fontSize: 22,
    fontWeight: 'bold',
    color: '#000',
    textAlign: 'center',
    marginBottom: 10,
  },
  noAccountText: {
    fontSize: 16,
    color: '#545454',
    textAlign: 'center',
    marginBottom: 30,
    lineHeight: 24,
  },
  setupButton: {
    backgroundColor: '#000',
    paddingVertical: 14,
    paddingHorizontal: 30,
    borderRadius: 8,
  },
  setupButtonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
});
