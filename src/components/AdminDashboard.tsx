import React, { useState, useEffect } from 'react';
import { 
  Users, 
  UserCheck, 
  UserPlus, 
  Heart, 
  Search, 
  Filter, 
  Download, 
  Plus, 
  Edit, 
  Trash2, 
  RefreshCw, 
  LogOut, 
  ArrowLeft,
  ChevronLeft,
  ChevronRight,
  Eye,
  Calendar,
  Phone,
  Mail,
  MapPin,
  Clock,
  AlertCircle,
  CheckCircle,
  XCircle,
  Loader2
} from 'lucide-react';
import { apiService } from '../services/api';
import PasswordModal from './PasswordModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
import PrayerRequestModal from './PrayerRequestModal';
import AdminSuccessModal, { SuccessType } from './AdminSuccessModal';

interface FormSubmission {
  id: string;
  name: string;
  surname: string;
  firstName: string;
  middleName: string;
  suffix: string;
  phone: string;
  email: string;
  address: string;
  attendeesStatus: '1st Time Guest' | 'Regular Attender';
  birthdate: string;
  dateOfBaptism?: string;
  dateOfSubmission: string;
  infoRequested: string[];
  prayerRequest: string;
  submittedAt?: string;
}

interface Stats {
  totalSubmissions: number;
  firstTimeGuests: number;
  regularAttenders: number;
  prayerRequests: number;
}

interface ConnectionStatus {
  isConnected: boolean;
  lastChecked: Date;
  error?: string;
}

const AdminDashboard: React.FC = () => {
  const [isAuthenticated, setIsAuthenticated] = useState(false);
  const [submissions, setSubmissions] = useState<FormSubmission[]>([]);
  const [stats, setStats] = useState<Stats>({
    totalSubmissions: 0,
    firstTimeGuests: 0,
    regularAttenders: 0,
    prayerRequests: 0,
  });
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [connectionStatus, setConnectionStatus] = useState<ConnectionStatus>({
    isConnected: false,
    lastChecked: new Date(),
  });

  // Pagination
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const itemsPerPage = 10;

  // Filters
  const [searchTerm, setSearchTerm] = useState('');
  const [attendeesStatusFilter, setAttendeesStatusFilter] = useState('All');
  const [dateFromFilter, setDateFromFilter] = useState('');
  const [dateToFilter, setDateToFilter] = useState('');

  // Modals
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [successCount, setSuccessCount] = useState(1);

  // Selected items
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);
  const [selectedPrayerRequest, setSelectedPrayerRequest] = useState<{
    request: string;
    userName: string;
  } | null>(null);

  // Auto-refresh
  const [autoRefresh, setAutoRefresh] = useState(true);
  const [lastRefresh, setLastRefresh] = useState<Date>(new Date());

  // Format name with suffix - Enhanced to show suffix when present
  const formatName = (submission: FormSubmission): string => {
    const { surname, firstName, middleName, suffix } = submission;
    
    let formattedName = `${surname}, ${firstName}`;
    
    if (middleName && middleName.trim() && middleName.toLowerCase() !== 'n/a') {
      formattedName += ` ${middleName}`;
    }
    
    // Add suffix if it exists and is not empty or N/A
    if (suffix && suffix.trim() && suffix.toLowerCase() !== 'n/a') {
      formattedName += ` ${suffix}`;
    }
    
    return formattedName;
  };

  // Check backend connection
  const checkConnection = async () => {
    try {
      const response = await apiService.healthCheck();
      setConnectionStatus({
        isConnected: response.status === 'success' && response.mongodb_connected === true,
        lastChecked: new Date(),
        error: response.status === 'error' ? response.message : undefined,
      });
    } catch (error) {
      setConnectionStatus({
        isConnected: false,
        lastChecked: new Date(),
        error: 'Failed to connect to backend server',
      });
    }
  };

  // Load data
  const loadData = async (page = 1, showLoading = true) => {
    if (showLoading) setLoading(true);
    setError(null);

    try {
      // Load submissions with filters
      const submissionsResponse = await apiService.getSubmissions({
        page,
        limit: itemsPerPage,
        search: searchTerm,
        attendeesStatus: attendeesStatusFilter === 'All' ? '' : attendeesStatusFilter,
        dateFrom: dateFromFilter,
        dateTo: dateToFilter,
      });

      if (submissionsResponse.status === 'success') {
        setSubmissions(submissionsResponse.data || []);
        setCurrentPage(submissionsResponse.pagination?.page || 1);
        setTotalPages(submissionsResponse.pagination?.pages || 1);
        setTotalSubmissions(submissionsResponse.pagination?.total || 0);
      } else {
        throw new Error(submissionsResponse.message || 'Failed to load submissions');
      }

      // Load stats
      const statsResponse = await apiService.getStats();
      if (statsResponse.status === 'success') {
        setStats(statsResponse.data || {
          totalSubmissions: 0,
          firstTimeGuests: 0,
          regularAttenders: 0,
          prayerRequests: 0,
        });
      }

      setLastRefresh(new Date());
    } catch (error) {
      console.error('Error loading data:', error);
      setError(error instanceof Error ? error.message : 'Failed to load data');
    } finally {
      if (showLoading) setLoading(false);
    }
  };

  // Initial load and connection check
  useEffect(() => {
    if (isAuthenticated) {
      checkConnection();
      loadData();
    }
  }, [isAuthenticated]);

  // Auto-refresh effect
  useEffect(() => {
    if (!isAuthenticated || !autoRefresh) return;

    const interval = setInterval(() => {
      loadData(currentPage, false);
      checkConnection();
    }, 10 * 60 * 1000); // 10 minutes

    return () => clearInterval(interval);
  }, [isAuthenticated, autoRefresh, currentPage, searchTerm, attendeesStatusFilter, dateFromFilter, dateToFilter]);

  // Handle filter changes
  useEffect(() => {
    if (isAuthenticated) {
      setCurrentPage(1);
      loadData(1);
    }
  }, [searchTerm, attendeesStatusFilter, dateFromFilter, dateToFilter]);

  // Handle pagination
  const handlePageChange = (page: number) => {
    setCurrentPage(page);
    loadData(page);
  };

  // Handle refresh
  const handleRefresh = () => {
    loadData(currentPage);
    checkConnection();
  };

  // Handle logout
  const handleLogout = () => {
    setIsAuthenticated(false);
    // Clear all state
    setSubmissions([]);
    setStats({
      totalSubmissions: 0,
      firstTimeGuests: 0,
      regularAttenders: 0,
      prayerRequests: 0,
    });
    setCurrentPage(1);
    setSearchTerm('');
    setAttendeesStatusFilter('All');
    setDateFromFilter('');
    setDateToFilter('');
  };

  // Handle back to form
  const handleBackToForm = () => {
    window.location.href = '/';
  };

  // Handle success operations
  const handleAddSuccess = () => {
    setShowAddModal(false);
    setSuccessType('add');
    setSuccessCount(1);
    setShowSuccessModal(true);
    loadData(currentPage);
  };

  const handleEditSuccess = () => {
    setShowEditModal(false);
    setEditingSubmission(null);
    setSuccessType('edit');
    setSuccessCount(1);
    setShowSuccessModal(true);
    loadData(currentPage);
  };

  const handleDeleteSuccess = (count: number) => {
    setShowDeleteModal(false);
    setSuccessType('delete');
    setSuccessCount(count);
    setShowSuccessModal(true);
    loadData(currentPage);
  };

  // Handle prayer request view
  const handleViewPrayerRequest = (submission: FormSubmission) => {
    if (submission.prayerRequest && submission.prayerRequest.trim()) {
      setSelectedPrayerRequest({
        request: submission.prayerRequest,
        userName: formatName(submission),
      });
      setShowPrayerModal(true);
    }
  };

  // Export to CSV
  const exportToCSV = () => {
    if (submissions.length === 0) {
      alert('No data to export');
      return;
    }

    const headers = [
      'Name',
      'Phone',
      'Email',
      'Address',
      'Attendees Status',
      'Birthdate',
      'Date of Baptism',
      'Date of Submission',
      'Info Requested',
      'Prayer Request',
      'Submitted At'
    ];

    const csvData = submissions.map(submission => [
      formatName(submission), // Use formatName to include suffix
      submission.phone || '',
      submission.email || '',
      submission.address || '',
      submission.attendeesStatus || '',
      submission.birthdate || '',
      submission.dateOfBaptism || '',
      submission.dateOfSubmission || '',
      submission.infoRequested?.join(', ') || '',
      submission.prayerRequest || '',
      submission.submittedAt ? new Date(submission.submittedAt).toLocaleString() : ''
    ]);

    const csvContent = [headers, ...csvData]
      .map(row => row.map(cell => `"${cell}"`).join(','))
      .join('\n');

    const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
    const link = document.createElement('a');
    const url = URL.createObjectURL(blob);
    link.setAttribute('href', url);
    link.setAttribute('download', `upc-deparo-submissions-${new Date().toISOString().split('T')[0]}.csv`);
    link.style.visibility = 'hidden';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  // Clear filters
  const clearFilters = () => {
    setSearchTerm('');
    setAttendeesStatusFilter('All');
    setDateFromFilter('');
    setDateToFilter('');
  };

  if (!isAuthenticated) {
    return <PasswordModal onAuthenticate={() => setIsAuthenticated(true)} />;
  }

  return (
    <div className="min-h-screen bg-gray-50">
      {/* Header */}
      <div className="bg-white shadow-sm border-b">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
          <div className="flex justify-between items-center py-4">
            <div className="flex items-center gap-4">
              <div className="flex items-center gap-3">
                <div className="w-10 h-10 bg-teal-500 rounded-lg flex items-center justify-center">
                  <Users className="w-6 h-6 text-white" />
                </div>
                <div>
                  <h1 className="text-xl font-bold text-gray-900">UPC Deparo Admin Dashboard</h1>
                  <p className="text-sm text-gray-600">
                    View Submitted Form Data
                    <span className="ml-2">
                      Last refresh: {lastRefresh.toLocaleTimeString()}
                      {autoRefresh && <span className="text-teal-600"> (Auto-refresh: 10 min)</span>}
                    </span>
                  </p>
                </div>
              </div>
            </div>
            
            <div className="flex items-center gap-3">
              {/* Connection Status */}
              <div className="flex items-center gap-2">
                {connectionStatus.isConnected ? (
                  <div className="flex items-center gap-1 text-green-600">
                    <CheckCircle size={16} />
                    <span className="text-sm font-medium">Connected</span>
                  </div>
                ) : (
                  <div className="flex items-center gap-1 text-red-600">
                    <XCircle size={16} />
                    <span className="text-sm font-medium">Disconnected</span>
                  </div>
                )}
              </div>

              <button
                onClick={handleRefresh}
                disabled={loading}
                className="flex items-center gap-2 px-3 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
              >
                <RefreshCw className={`w-4 h-4 ${loading ? 'animate-spin' : ''}`} />
                <span className="hidden sm:inline">Refresh</span>
              </button>

              <button
                onClick={handleBackToForm}
                className="flex items-center gap-2 px-3 py-2 bg-gray-500 text-white rounded-lg hover:bg-gray-600 transition-colors duration-200"
              >
                <ArrowLeft className="w-4 h-4" />
                <span className="hidden sm:inline">Back to Form</span>
              </button>

              <button
                onClick={handleLogout}
                className="flex items-center gap-2 px-3 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 transition-colors duration-200"
              >
                <LogOut className="w-4 h-4" />
                <span className="hidden sm:inline">Logout</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Error Message */}
        {error && (
          <div className="mb-6 bg-red-50 border border-red-200 rounded-lg p-4">
            <div className="flex items-center gap-2">
              <AlertCircle className="w-5 h-5 text-red-600" />
              <p className="text-red-800">{error}</p>
            </div>
          </div>
        )}

        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6 border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Total Submissions</p>
                <p className="text-2xl font-bold text-gray-900">{stats.totalSubmissions}</p>
              </div>
              <div className="w-12 h-12 bg-blue-100 rounded-lg flex items-center justify-center">
                <Users className="w-6 h-6 text-blue-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">First Time Guests</p>
                <p className="text-2xl font-bold text-gray-900">{stats.firstTimeGuests}</p>
              </div>
              <div className="w-12 h-12 bg-green-100 rounded-lg flex items-center justify-center">
                <UserPlus className="w-6 h-6 text-green-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Regular Attenders</p>
                <p className="text-2xl font-bold text-gray-900">{stats.regularAttenders}</p>
              </div>
              <div className="w-12 h-12 bg-teal-100 rounded-lg flex items-center justify-center">
                <UserCheck className="w-6 h-6 text-teal-600" />
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border">
            <div className="flex items-center justify-between">
              <div>
                <p className="text-sm font-medium text-gray-600">Prayer Requests</p>
                <p className="text-2xl font-bold text-gray-900">{stats.prayerRequests}</p>
              </div>
              <div className="w-12 h-12 bg-purple-100 rounded-lg flex items-center justify-center">
                <Heart className="w-6 h-6 text-purple-600" />
              </div>
            </div>
          </div>
        </div>

        {/* Filters and Actions */}
        <div className="bg-white rounded-lg shadow-sm border mb-6">
          <div className="p-6">
            <div className="flex flex-col lg:flex-row gap-4">
              {/* Search */}
              <div className="flex-1">
                <div className="relative">
                  <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-4 h-4" />
                  <input
                    type="text"
                    placeholder="Search by name, email, or phone..."
                    value={searchTerm}
                    onChange={(e) => setSearchTerm(e.target.value)}
                    className="w-full pl-10 pr-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                  />
                </div>
              </div>

              {/* Filters */}
              <div className="flex flex-col sm:flex-row gap-4">
                <select
                  value={attendeesStatusFilter}
                  onChange={(e) => setAttendeesStatusFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                >
                  <option value="All">All Status</option>
                  <option value="1st Time Guest">1st Time Guest</option>
                  <option value="Regular Attender">Regular Attender</option>
                </select>

                <input
                  type="date"
                  placeholder="From Date"
                  value={dateFromFilter}
                  onChange={(e) => setDateFromFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />

                <input
                  type="date"
                  placeholder="To Date"
                  value={dateToFilter}
                  onChange={(e) => setDateToFilter(e.target.value)}
                  className="px-3 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent"
                />

                <button
                  onClick={clearFilters}
                  className="px-4 py-2 text-gray-600 hover:text-gray-800 transition-colors duration-200"
                >
                  Clear
                </button>
              </div>
            </div>

            {/* Action Buttons */}
            <div className="flex flex-col sm:flex-row justify-between items-start sm:items-center gap-4 mt-4 pt-4 border-t">
              <div className="flex flex-wrap gap-2">
                <button
                  onClick={() => setShowAddModal(true)}
                  className="flex items-center gap-2 px-4 py-2 bg-green-500 text-white rounded-lg hover:bg-green-600 transition-colors duration-200"
                >
                  <Plus size={16} />
                  Add New
                </button>

                <button
                  onClick={() => setShowEditModal(true)}
                  disabled={submissions.length === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-blue-500 text-white rounded-lg hover:bg-blue-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                >
                  <Edit size={16} />
                  Edit
                </button>

                <button
                  onClick={() => setShowDeleteModal(true)}
                  disabled={submissions.length === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-red-500 text-white rounded-lg hover:bg-red-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                >
                  <Trash2 size={16} />
                  Delete
                </button>
              </div>

              <div className="flex gap-2">
                <button
                  onClick={exportToCSV}
                  disabled={submissions.length === 0}
                  className="flex items-center gap-2 px-4 py-2 bg-teal-500 text-white rounded-lg hover:bg-teal-600 disabled:opacity-50 disabled:cursor-not-allowed transition-colors duration-200"
                >
                  <Download size={16} />
                  Export CSV
                </button>

                <label className="flex items-center gap-2 text-sm text-gray-600">
                  <input
                    type="checkbox"
                    checked={autoRefresh}
                    onChange={(e) => setAutoRefresh(e.target.checked)}
                    className="rounded"
                  />
                  Auto-refresh
                </label>
              </div>
            </div>
          </div>
        </div>

        {/* Data Table */}
        <div className="bg-white rounded-lg shadow-sm border">
          {loading ? (
            <div className="flex items-center justify-center py-12">
              <Loader2 className="w-8 h-8 animate-spin text-teal-500" />
              <span className="ml-2 text-gray-600">Loading...</span>
            </div>
          ) : submissions.length === 0 ? (
            <div className="text-center py-12">
              <Users className="w-12 h-12 text-gray-400 mx-auto mb-4" />
              <p className="text-gray-600">No submissions found</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="w-full table-fixed">
                  <thead className="bg-gray-50 border-b">
                    <tr>
                      <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Name
                      </th>
                      <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Contact
                      </th>
                      <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Attendees Status
                      </th>
                      <th className="w-24 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Birthdate
                      </th>
                      <th className="w-28 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Date of Baptism
                      </th>
                      <th className="w-28 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Date of Submission
                      </th>
                      <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Info Requested
                      </th>
                      <th className="w-48 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Address
                      </th>
                      <th className="w-32 px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">
                        Prayer Request
                      </th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {submissions.map((submission) => (
                      <tr key={submission.id} className="hover:bg-gray-50">
                        <td className="px-6 py-4">
                          <div className="table-cell-wrap">
                            <div className="font-medium text-gray-900 text-sm">
                              {formatName(submission)}
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="table-cell-wrap text-sm text-gray-600">
                            {submission.phone && (
                              <div className="flex items-center gap-1 mb-1">
                                <Phone size={12} />
                                <span>{submission.phone}</span>
                              </div>
                            )}
                            {submission.email && (
                              <div className="flex items-center gap-1">
                                <Mail size={12} />
                                <span className="break-all">{submission.email}</span>
                              </div>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            submission.attendeesStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {submission.attendeesStatus}
                          </span>
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 table-cell-wrap">
                          {submission.birthdate || '-'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 table-cell-wrap">
                          {submission.dateOfBaptism || '-'}
                        </td>
                        <td className="px-6 py-4 text-sm text-gray-600 table-cell-wrap">
                          {submission.dateOfSubmission}
                        </td>
                        <td className="px-6 py-4">
                          <div className="table-cell-wrap">
                            {submission.infoRequested && submission.infoRequested.length > 0 ? (
                              <div className="flex flex-wrap gap-1">
                                {submission.infoRequested.map((info, index) => (
                                  <span
                                    key={index}
                                    className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                                      info === 'Becoming a Christian' ? 'bg-blue-100 text-blue-800' :
                                      info === 'Volunteer' ? 'bg-green-100 text-green-800' :
                                      info === 'Small Group' ? 'bg-purple-100 text-purple-800' :
                                      'bg-orange-100 text-orange-800'
                                    }`}
                                  >
                                    {info === 'Becoming a Christian' ? 'Becoming a Christian' :
                                     info === 'Volunteer' ? 'Volunteer' :
                                     info === 'Small Group' ? 'Small Group' :
                                     'Baptism & Counseling'}
                                  </span>
                                ))}
                              </div>
                            ) : (
                              <span className="text-gray-400 italic">None</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="table-cell-wrap text-sm text-gray-600">
                            {submission.address ? (
                              <div className="flex items-start gap-1">
                                <MapPin size={12} className="mt-0.5 flex-shrink-0" />
                                <span>{submission.address}</span>
                              </div>
                            ) : (
                              <span className="text-gray-400 italic">No address provided</span>
                            )}
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="table-cell-wrap">
                            {submission.prayerRequest && submission.prayerRequest.trim() ? (
                              <button
                                onClick={() => handleViewPrayerRequest(submission)}
                                className="flex items-center gap-1 text-green-600 hover:text-green-800 transition-colors duration-200"
                              >
                                <Heart size={14} />
                                <span className="text-sm">View Request</span>
                              </button>
                            ) : (
                              <span className="text-gray-400 italic text-sm">No prayer request</span>
                            )}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="lg:hidden">
                <div className="divide-y divide-gray-200">
                  {submissions.map((submission) => (
                    <div key={submission.id} className="p-4 mobile-table-card">
                      <div className="space-y-3">
                        {/* Name and Status */}
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-medium text-gray-900 text-sm">
                              {formatName(submission)}
                            </h3>
                          </div>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            submission.attendeesStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {submission.attendeesStatus}
                          </span>
                        </div>

                        {/* Contact Info */}
                        <div className="space-y-1">
                          {submission.phone && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <Phone size={14} />
                              <span>{submission.phone}</span>
                            </div>
                          )}
                          {submission.email && (
                            <div className="flex items-center gap-2 text-sm text-gray-600">
                              <Mail size={14} />
                              <span className="break-all">{submission.email}</span>
                            </div>
                          )}
                        </div>

                        {/* Dates */}
                        <div className="grid grid-cols-1 gap-2 text-sm text-gray-600">
                          {submission.birthdate && (
                            <div className="flex items-center gap-2">
                              <Calendar size={14} />
                              <span>Born: {submission.birthdate}</span>
                            </div>
                          )}
                          {submission.dateOfBaptism && (
                            <div className="flex items-center gap-2">
                              <Calendar size={14} />
                              <span>Baptized: {submission.dateOfBaptism}</span>
                            </div>
                          )}
                          <div className="flex items-center gap-2">
                            <Clock size={14} />
                            <span>Submitted: {submission.dateOfSubmission}</span>
                          </div>
                        </div>

                        {/* Address */}
                        {submission.address && (
                          <div className="flex items-start gap-2 text-sm text-gray-600">
                            <MapPin size={14} className="mt-0.5 flex-shrink-0" />
                            <span>{submission.address}</span>
                          </div>
                        )}

                        {/* Info Requested */}
                        {submission.infoRequested && submission.infoRequested.length > 0 && (
                          <div>
                            <p className="text-xs font-medium text-gray-500 mb-2">Information Requested:</p>
                            <div className="flex flex-wrap gap-1">
                              {submission.infoRequested.map((info, index) => (
                                <span
                                  key={index}
                                  className={`inline-flex px-2 py-1 text-xs font-medium rounded-full ${
                                    info === 'Becoming a Christian' ? 'bg-blue-100 text-blue-800' :
                                    info === 'Volunteer' ? 'bg-green-100 text-green-800' :
                                    info === 'Small Group' ? 'bg-purple-100 text-purple-800' :
                                    'bg-orange-100 text-orange-800'
                                  }`}
                                >
                                  {info === 'Becoming a Christian' ? 'Becoming a Christian' :
                                   info === 'Volunteer' ? 'Volunteer' :
                                   info === 'Small Group' ? 'Small Group' :
                                   'Baptism & Counseling'}
                                </span>
                              ))}
                            </div>
                          </div>
                        )}

                        {/* Prayer Request */}
                        {submission.prayerRequest && submission.prayerRequest.trim() && (
                          <div>
                            <button
                              onClick={() => handleViewPrayerRequest(submission)}
                              className="flex items-center gap-2 text-green-600 hover:text-green-800 transition-colors duration-200"
                            >
                              <Heart size={16} />
                              <span className="text-sm font-medium">View Prayer Request</span>
                            </button>
                          </div>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-6 py-4 border-t bg-gray-50">
                  <div className="flex items-center justify-between">
                    <div className="text-sm text-gray-600">
                      Showing {((currentPage - 1) * itemsPerPage) + 1} to {Math.min(currentPage * itemsPerPage, totalSubmissions)} of {totalSubmissions} results
                    </div>
                    
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => handlePageChange(currentPage - 1)}
                        disabled={currentPage === 1}
                        className="p-2 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ChevronLeft size={16} />
                      </button>
                      
                      <div className="flex gap-1">
                        {Array.from({ length: Math.min(5, totalPages) }, (_, i) => {
                          let pageNum;
                          if (totalPages <= 5) {
                            pageNum = i + 1;
                          } else if (currentPage <= 3) {
                            pageNum = i + 1;
                          } else if (currentPage >= totalPages - 2) {
                            pageNum = totalPages - 4 + i;
                          } else {
                            pageNum = currentPage - 2 + i;
                          }
                          
                          return (
                            <button
                              key={pageNum}
                              onClick={() => handlePageChange(pageNum)}
                              className={`px-3 py-1 text-sm rounded-lg ${
                                currentPage === pageNum
                                  ? 'bg-teal-500 text-white'
                                  : 'border border-gray-300 hover:bg-gray-100'
                              }`}
                            >
                              {pageNum}
                            </button>
                          );
                        })}
                      </div>
                      
                      <button
                        onClick={() => handlePageChange(currentPage + 1)}
                        disabled={currentPage === totalPages}
                        className="p-2 border border-gray-300 rounded-lg hover:bg-gray-100 disabled:opacity-50 disabled:cursor-not-allowed"
                      >
                        <ChevronRight size={16} />
                      </button>
                    </div>
                  </div>
                </div>
              )}
            </>
          )}
        </div>
      </div>

      {/* Modals */}
      <AddFormModal
        isOpen={showAddModal}
        onClose={() => setShowAddModal(false)}
        onSuccess={handleAddSuccess}
      />

      <EditFormModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={handleEditSuccess}
        submissions={submissions}
        editingSubmission={editingSubmission}
        setEditingSubmission={setEditingSubmission}
      />

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onSuccess={handleDeleteSuccess}
        submissions={submissions}
      />

      {selectedPrayerRequest && (
        <PrayerRequestModal
          isOpen={showPrayerModal}
          onClose={() => {
            setShowPrayerModal(false);
            setSelectedPrayerRequest(null);
          }}
          prayerRequest={selectedPrayerRequest.request}
          userName={selectedPrayerRequest.userName}
        />
      )}

      <AdminSuccessModal
        isOpen={showSuccessModal}
        onClose={() => setShowSuccessModal(false)}
        type={successType}
        count={successCount}
      />
    </div>
  );
};

export default AdminDashboard;