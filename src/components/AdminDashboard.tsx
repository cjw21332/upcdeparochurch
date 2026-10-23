import React, { useState, useEffect, useRef, useCallback } from 'react';
import { 
  Users, 
  UserCheck, 
  UserPlus, 
  Heart, 
  Search, 
  Download, 
  Plus, 
  Edit, 
  Trash2, 
  RefreshCw,
  Wifi,
  WifiOff,
  ChevronDown,
  Eye
} from 'lucide-react';
import { apiService } from '../services/api';
import { createExportFile } from '../utils/exportSubmissions';
import PasswordModal from './PasswordModal';
import AddFormModal from './AddFormModal';
import EditFormModal from './EditFormModal';
import DeleteModal from './DeleteModal';
import AdminSuccessModal, { SuccessType } from './AdminSuccessModal';
import PrayerRequestModal from './PrayerRequestModal';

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
  department?: string;
}

interface Stats {
  totalSubmissions: number;
  firstTimeGuests: number;
  regularAttenders: number;
  prayerRequests: number;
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
  const [loadError, setLoadError] = useState('');
  const latestLoad = useRef(0);
  const [exporting, setExporting] = useState(false);
  const [searchTerm, setSearchTerm] = useState('');
  const [attendeesStatusFilter, setAttendeesStatusFilter] = useState('All');
  const [departmentFilter, setDepartmentFilter] = useState('all');
  const [sortOrder, setSortOrder] = useState<'newest' | 'oldest' | 'a-z' | 'z-a'>('newest');
  const [fromDate, setFromDate] = useState('');
  const [toDate, setToDate] = useState('');
  const [selectedInfoRequested, setSelectedInfoRequested] = useState<string[]>([]);
  const [currentPage, setCurrentPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);
  const [totalSubmissions, setTotalSubmissions] = useState(0);
  const [isConnected, setIsConnected] = useState<boolean | null>(null);
  const [connectionChecking, setConnectionChecking] = useState(false);
  
  // Modal states
  const [showAddModal, setShowAddModal] = useState(false);
  const [showEditModal, setShowEditModal] = useState(false);
  const [showDeleteModal, setShowDeleteModal] = useState(false);
  const [showSuccessModal, setShowSuccessModal] = useState(false);
  const [successType, setSuccessType] = useState<SuccessType>('add');
  const [successCount, setSuccessCount] = useState(1);
  const [editingSubmission, setEditingSubmission] = useState<FormSubmission | null>(null);
  const [selectionSubmissions, setSelectionSubmissions] = useState<FormSubmission[]>([]);
  
  // Prayer request modal
  const [showPrayerModal, setShowPrayerModal] = useState(false);
  const [selectedPrayerRequest, setSelectedPrayerRequest] = useState('');
  const [selectedUserName, setSelectedUserName] = useState('');

  const itemsPerPage = 10;

  // Check backend connection
  const checkConnection = async () => {
    setConnectionChecking(true);
    try {
      const response = await apiService.healthCheck();
      setIsConnected(response.status === 'success' && response.mongodb_connected === true);
    } catch {
      setIsConnected(false);
    } finally {
      setConnectionChecking(false);
    }
  };

  // Load all active submissions (no pagination)
  const loadAllSubmissions = async () => {
    try {
      const records: FormSubmission[] = [];
      let page = 1;
      let pages = 1;
      do {
        const response = await apiService.getSubmissions({
        page,
        limit: 1000,
        sort: sortOrder,
        search: searchTerm,
        attendeesStatus: attendeesStatusFilter === 'All' ? '' : attendeesStatusFilter,
        department: departmentFilter === 'all' ? '' : departmentFilter,
        dateFrom: fromDate, dateTo: toDate, infoRequested: selectedInfoRequested.join('|'),
      });

        if (response.status !== 'success') throw new Error(response.message || 'Unable to load records');
        records.push(...(response.data || []));
        pages = response.pagination?.pages || 1;
        page++;
      } while (page <= pages);
      return records;
    } catch (error) {
      console.error('Error loading all submissions:', error);
      return [];
    }
  };

  // Load data
  const loadData = useCallback(async () => {
    const requestId = ++latestLoad.current;
    setLoading(true);
    setLoadError('');
    try {
      // Load submissions with filters for display
      const [submissionsResponse, statsResponse] = await Promise.all([apiService.getSubmissions({
        page: currentPage,
        limit: itemsPerPage,
        sort: sortOrder,
        search: searchTerm,
        attendeesStatus: attendeesStatusFilter === 'All' ? '' : attendeesStatusFilter,
        department: departmentFilter === 'all' ? '' : departmentFilter,
        dateFrom: fromDate, dateTo: toDate, infoRequested: selectedInfoRequested.join('|'),
      }), apiService.getStats()]);
      if (requestId !== latestLoad.current) return;
      
      console.log('📊 Department filter sent:', departmentFilter === 'all' ? '' : departmentFilter);

      if (submissionsResponse.status === 'success') {
        setSubmissions(submissionsResponse.data || []);
        setTotalPages(submissionsResponse.pagination?.pages || 1);
        setTotalSubmissions(submissionsResponse.pagination?.total || 0);
      }

      if (submissionsResponse.status !== 'success') {
        setSubmissions([]);
        setLoadError(submissionsResponse.message || 'Unable to load records');
      }
      if (statsResponse.status === 'success') {
        setStats(statsResponse.data);
      }
    } catch (error) {
      console.error('Error loading data:', error);
    } finally {
      if (requestId === latestLoad.current) setLoading(false);
    }
  }, [currentPage, sortOrder, searchTerm, attendeesStatusFilter, departmentFilter, fromDate, toDate, selectedInfoRequested]);

  // One connection check per sign-in, rather than on every filter change.
  useEffect(() => {
    if (isAuthenticated) checkConnection();
  }, [isAuthenticated]);

  // Coalesce rapid filter changes and ignore responses for the previous filters.
  useEffect(() => {
    if (!isAuthenticated) return;
    const timer = setTimeout(() => loadData(), 250);
    return () => {
      clearTimeout(timer);
      // This counter cancels pending data loads; it is not a DOM node ref.
      // eslint-disable-next-line react-hooks/exhaustive-deps
      latestLoad.current++;
    };
  }, [isAuthenticated, loadData]);

  useEffect(() => {
    const expireSession = () => {
      latestLoad.current++;
      setIsAuthenticated(false);
      setSubmissions([]);
      setSelectionSubmissions([]);
      setShowEditModal(false);
      setShowDeleteModal(false);
      setShowPrayerModal(false);
      setShowAddModal(false);
      setEditingSubmission(null);
      setSelectedPrayerRequest('');
      setSelectedUserName('');
    };
    window.addEventListener('admin-session-expired', expireSession);
    return () => window.removeEventListener('admin-session-expired', expireSession);
  }, []);

  const handleExport = async (format: 'pdf' | 'xlsx') => {
    if (exporting) return;
    setExporting(true);
    try {
      const allData: FormSubmission[] = [];
      let page = 1;
      let pages = 1;
      do {
        const response = await apiService.getSubmissions({
          page, limit: 1000, sort: 'a-z', search: searchTerm,
          attendeesStatus: attendeesStatusFilter === 'All' ? '' : attendeesStatusFilter,
          department: departmentFilter === 'all' ? '' : departmentFilter,
          dateFrom: fromDate, dateTo: toDate, infoRequested: selectedInfoRequested.join('|')
        });
        if (response.status !== 'success') throw new Error(response.message || 'Unable to load records');
        allData.push(...(response.data || []));
        pages = response.pagination?.pages || 1;
        page++;
      } while (page <= pages);
      const data = allData;
      
      if (data.length === 0) {
        alert('No data to export');
        return;
      }

      const blob = await createExportFile(data, format);
      const link = document.createElement('a');
      const url = URL.createObjectURL(blob);
      link.setAttribute('href', url);
      link.setAttribute('download', `upc-deparo-submissions-${new Date().toISOString().split('T')[0]}.${format}`);
      link.style.visibility = 'hidden';
      document.body.appendChild(link);
      link.click();
      document.body.removeChild(link);
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch (error) {
      console.error('Error exporting records:', error);
      alert('Export failed. Please try again.');
    } finally {
      setExporting(false);
    }
  };

  const handleSuccessModalClose = () => {
    setShowSuccessModal(false);
    loadData(); // Refresh data after successful operation
  };

  const handlePrayerRequestClick = (prayerRequest: string, userName: string) => {
    setSelectedPrayerRequest(prayerRequest);
    setSelectedUserName(userName);
    setShowPrayerModal(true);
  };

  const getDepartmentLabel = (departmentCode?: string): string => {
    if (!departmentCode) return '—';
    
    const departmentMap: { [key: string]: string } = {
      'amd': 'Apostolic Men\'s Department (AMD)',
      'AMD': 'Apostolic Men\'s Department (AMD)',
      'lmd': 'Ladies Ministries Department (LMD)',
      'LMD': 'Ladies Ministries Department (LMD)',
      'ymd': 'Youth Ministries Department (YMD)',
      'YMD': 'Youth Ministries Department (YMD)',
      'Apostolic Men\'s Department (AMD)': 'Apostolic Men\'s Department (AMD)',
      'Ladies Ministries Department (LMD)': 'Ladies Ministries Department (LMD)',
      'Youth Ministries Department (YMD)': 'Youth Ministries Department (YMD)'
    };
    
    return departmentMap[departmentCode] || departmentCode || '—';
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
            <div className="flex items-center gap-3">
              <img 
                src="/images/logo1.png" 
                alt="UPC Deparo Church Logo" 
                className="h-10 w-10 object-contain"
              />
              <div>
                <h1 className="text-xl font-semibold text-gray-900">Admin Dashboard</h1>
                <p className="text-sm text-gray-600">UPC Deparo Church</p>
              </div>
            </div>
            
            {/* Connection Status */}
            <div className="flex items-center gap-4">
              <button onClick={() => {
                apiService.logout();
                window.dispatchEvent(new Event('admin-session-expired'));
              }} className="text-sm text-gray-600 hover:text-gray-900">Sign out</button>
              <div className="flex items-center gap-2">
                {connectionChecking ? (
                  <RefreshCw className="w-4 h-4 text-gray-400 animate-spin" />
                ) : isConnected ? (
                  <Wifi className="w-4 h-4 text-green-500" />
                ) : (
                  <WifiOff className="w-4 h-4 text-red-500" />
                )}
                <span className={`text-sm font-medium ${
                  isConnected ? 'text-green-600' : 'text-red-600'
                }`}>
                  {connectionChecking ? 'Checking...' : isConnected ? 'Connected' : 'Disconnected'}
                </span>
                <button
                  onClick={checkConnection}
                  className="text-gray-400 hover:text-gray-600 transition-colors"
                  title="Check connection"
                >
                  <RefreshCw className="w-4 h-4" />
                </button>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Main Content */}
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6">
        {/* Stats Cards */}
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-blue-100">
                <Users className="h-6 w-6 text-blue-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Total Information</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.totalSubmissions}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-green-100">
                <UserPlus className="h-6 w-6 text-green-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">First Time Guests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.firstTimeGuests}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-teal-100">
                <UserCheck className="h-6 w-6 text-teal-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Regular Attenders</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.regularAttenders}</p>
              </div>
            </div>
          </div>

          <div className="bg-white rounded-lg shadow-sm p-6 border border-gray-200">
            <div className="flex items-center">
              <div className="p-3 rounded-full bg-purple-100">
                <Heart className="h-6 w-6 text-purple-600" />
              </div>
              <div className="ml-4">
                <p className="text-sm font-medium text-gray-600">Prayer Requests</p>
                <p className="text-2xl font-semibold text-gray-900">{stats.prayerRequests}</p>
              </div>
            </div>
          </div>
        </div>

        {/* Filters & Search */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 p-6 mb-6">
          {/* First Row: Search, From Date, To Date */}
          <div className="flex flex-col lg:flex-row gap-4 mb-6 lg:items-end">
            {/* Search Bar - Much Wider */}
            <div className="flex-1 min-w-0">
              <div className="relative">
                <Search className="absolute left-3 top-1/2 transform -translate-y-1/2 text-gray-400 w-5 h-5" />
                <input
                  type="text"
                  placeholder="Search name, email, phone addr"
                  value={searchTerm}
                  onChange={(e) => { setSearchTerm(e.target.value); setCurrentPage(1); }}
                  className="w-full pl-10 pr-4 py-3 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                />
              </div>
            </div>

            {/* Date Range Filters - Less Wide */}
            <div className="flex gap-3 flex-shrink-0">
              <div className="w-48">
                <label className="block text-xs font-medium text-gray-600 mb-1">From Date</label>
                <input
                  type="date"
                  value={fromDate}
                  onChange={(e) => { setFromDate(e.target.value); setCurrentPage(1); }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                />
              </div>
              <div className="w-48">
                <label className="block text-xs font-medium text-gray-600 mb-1">To Date</label>
                <input
                  type="date"
                  value={toDate}
                  onChange={(e) => { setToDate(e.target.value); setCurrentPage(1); }}
                  className="w-full px-4 py-2 border border-gray-300 rounded-lg focus:ring-2 focus:ring-teal-500 focus:border-transparent text-sm"
                />
              </div>
            </div>

          </div>

          {/* Second Row: Attendees Status, Newest First, All Department, Export CSV */}
          <div className="flex flex-col lg:flex-row gap-4 mb-6 items-start lg:items-center lg:justify-start">
            {/* Attendees Status Filter */}
            <div className="relative flex-shrink-0">
              <select
                value={attendeesStatusFilter}
                onChange={(e) => { setAttendeesStatusFilter(e.target.value); setCurrentPage(1); }}
                className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-10 text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="All">All Attendees Status</option>
                <option value="1st Time Guest">1st Time Guest</option>
                <option value="Regular Attender">Regular Attender</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            {/* Sort Order */}
            <div className="relative flex-shrink-0">
              <select
                value={sortOrder}
                onChange={(e) => {
                  setSortOrder(e.target.value as 'newest' | 'oldest' | 'a-z' | 'z-a');
                  setCurrentPage(1);
                }}
                className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-10 text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="newest">Newest First</option>
                <option value="oldest">Oldest First</option>
                <option value="a-z">A to Z</option>
                <option value="z-a">Z to A</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            {/* Department Filter */}
            <div className="relative flex-shrink-0">
              <select
                value={departmentFilter}
                onChange={(e) => {
                  setDepartmentFilter(e.target.value);
                  setCurrentPage(1);
                }}
                className="appearance-none bg-white border border-gray-300 rounded-lg px-4 py-2 pr-10 text-sm focus:ring-2 focus:ring-teal-500 focus:border-transparent"
              >
                <option value="all">Select a department</option>
                <option value="amd">Apostolic Men's Department (AMD)</option>
                <option value="lmd">Ladies Ministries Department (LMD)</option>
                <option value="ymd">Youth Ministries Department (YMD)</option>
              </select>
              <ChevronDown className="absolute right-3 top-1/2 transform -translate-y-1/2 w-4 h-4 text-gray-400 pointer-events-none" />
            </div>

            <details className="relative w-full lg:flex-1" onKeyDown={(e) => {
              if (e.key === 'Escape') {
                e.currentTarget.open = false;
                e.currentTarget.querySelector('summary')?.focus();
              }
            }}>
              <summary className="list-none flex items-center justify-center gap-2 px-6 py-2 bg-teal-600 text-white text-sm font-medium rounded-lg hover:bg-teal-700 cursor-pointer focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-teal-700">
                <Download className="w-4 h-4" aria-hidden="true" />
                {exporting ? 'Exporting…' : 'Export'}
                <ChevronDown className="w-4 h-4" aria-hidden="true" />
              </summary>
              <div className="absolute right-0 top-full mt-2 z-20 w-full min-w-48 rounded-lg border border-gray-200 bg-white shadow-lg p-1" aria-busy={exporting}>
                {([['pdf', 'PDF (.pdf)'], ['xlsx', 'Excel (.xlsx)']] as const).map(([format, label]) => (
                  <button key={format} type="button" disabled={exporting}
                    onClick={(e) => {
                      e.currentTarget.closest('details')?.removeAttribute('open');
                      handleExport(format);
                    }}
                    className="block w-full rounded-md px-4 py-2 text-left text-sm text-gray-800 hover:bg-teal-50 focus-visible:bg-teal-50 focus-visible:outline focus-visible:outline-2 focus-visible:outline-teal-700 disabled:opacity-50">
                    {label}
                  </button>
                ))}
              </div>
            </details>
          </div>

          {/* Third Row: Filter by Information Requested + Action Buttons */}
          <div className="flex flex-col gap-4">
            <div>
              <label className="block text-sm font-medium text-gray-700 mb-3">Filter by Information Requested:</label>
              <div className="flex flex-wrap gap-3 items-center">
                {['Becoming a Christian', 'Volunteer', 'Small Group', 'Baptism & Counseling'].map((info) => (
                  <button
                    key={info}
                    onClick={() => {
                      setCurrentPage(1);
                      setSelectedInfoRequested(prev =>
                        prev.includes(info)
                          ? prev.filter(i => i !== info)
                          : [...prev, info]
                      );
                    }}
                    className={`px-4 py-2 rounded-full text-sm font-medium transition-colors duration-200 flex-shrink-0 ${
                      selectedInfoRequested.includes(info)
                        ? 'bg-gray-200 text-gray-800'
                        : 'bg-gray-100 text-gray-700 hover:bg-gray-200'
                    }`}
                  >
                    {info}
                  </button>
                ))}

                {/* Action Buttons */}
                <div className="flex flex-wrap gap-2 ml-auto">
                  <button
                    onClick={() => setShowAddModal(true)}
                    className="inline-flex items-center px-4 py-2 bg-green-600 text-white text-sm font-medium rounded-lg hover:bg-green-700 transition-colors duration-200 flex-shrink-0"
                  >
                    <Plus className="w-4 h-4 mr-2" />
                    Add Information
                  </button>
                  <button
                    onClick={async () => {
                      const allData = await loadAllSubmissions();
                      if (allData.length === 0) {
                        alert('No data available to edit');
                        return;
                      }
                      setEditingSubmission(null);
                      setSelectionSubmissions(allData);
                      setShowEditModal(true);
                    }}
                    className="inline-flex items-center px-4 py-2 bg-blue-600 text-white text-sm font-medium rounded-lg hover:bg-blue-700 transition-colors duration-200 flex-shrink-0"
                  >
                    <Edit className="w-4 h-4 mr-2" />
                    Edit Information
                  </button>
                  <button
                    onClick={async () => {
                      const allData = await loadAllSubmissions();
                      if (allData.length === 0) {
                        alert('No data available to delete');
                        return;
                      }
                      setShowDeleteModal(true);
                      setSelectionSubmissions(allData);
                    }}
                    className="inline-flex items-center px-4 py-2 bg-red-600 text-white text-sm font-medium rounded-lg hover:bg-red-700 transition-colors duration-200 flex-shrink-0"
                  >
                    <Trash2 className="w-4 h-4 mr-2" />
                    Delete Information
                  </button>
                </div>
              </div>
            </div>
          </div>
        </div>

        {/* Information Table */}
        <div className="bg-white rounded-lg shadow-sm border border-gray-200 overflow-hidden">
          <div className="px-4 py-3 border-b border-gray-200 flex justify-between items-center">
            <h3 className="text-lg font-medium text-gray-900">
              Information ({totalSubmissions} total)
            </h3>
            <button
              onClick={loadData}
              disabled={loading}
              className="inline-flex items-center px-3 py-1 text-sm text-gray-600 hover:text-gray-900 transition-colors duration-200"
            >
              <RefreshCw className={`w-4 h-4 mr-1 ${loading ? 'animate-spin' : ''}`} />
              Refresh
            </button>
          </div>

          {loadError ? <p role="alert" className="p-4 text-red-700">{loadError}</p> : loading ? (
            <div className="p-8 text-center">
              <RefreshCw className="w-6 h-6 animate-spin mx-auto mb-2 text-gray-400" />
              <p className="text-gray-500">Loading information...</p>
            </div>
          ) : submissions.length === 0 ? (
            <div className="p-8 text-center">
              <Users className="w-12 h-12 mx-auto mb-4 text-gray-300" />
              <p className="text-gray-500">No information found</p>
            </div>
          ) : (
            <>
              {/* Desktop Table */}
              <div className="hidden lg:block overflow-x-auto">
                <table className="min-w-full divide-y divide-gray-200 table-fixed">
                  <thead className="bg-gray-50">
                    <tr>
                      <th className="w-48 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Name</th>
                      <th className="w-64 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Complete Address</th>
                      <th className="w-40 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Contact</th>
                      <th className="w-28 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Birthdate</th>
                      <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Attendees Status</th>
                      <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Baptism</th>
                      <th className="w-48 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Department</th>
                      <th className="w-40 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Info Requested</th>
                      <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Prayer Request</th>
                      <th className="w-32 px-4 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wider">Date of Submission</th>
                    </tr>
                  </thead>
                  <tbody className="bg-white divide-y divide-gray-200">
                    {submissions.map((submission) => (
                      <tr key={submission.id} className="hover:bg-gray-50 transition-colors duration-150">
                        <td className="w-48 px-4 py-4 text-sm">
                          <div className="table-cell-wrap">
                            <div className="font-medium text-gray-900">{submission.name}</div>
                          </div>
                        </td>
                        <td className="w-64 px-4 py-4 text-sm">
                          <div className="table-cell-wrap text-gray-600">
                            {submission.address || '—'}
                          </div>
                        </td>
                        <td className="w-40 px-4 py-4 text-sm">
                          <div className="table-cell-wrap">
                            <div className="text-gray-900">{submission.phone || '—'}</div>
                            <div className="text-gray-600 text-xs">{submission.email || '—'}</div>
                          </div>
                        </td>
                        <td className="w-28 px-4 py-4 text-sm">
                          <div className="table-cell-wrap text-gray-600">
                            {submission.birthdate || '—'}
                          </div>
                        </td>
                        <td className="w-32 px-4 py-4 text-sm">
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            submission.attendeesStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {submission.attendeesStatus}
                          </span>
                        </td>
                        <td className="w-32 px-4 py-4 text-sm">
                          <div className="table-cell-wrap text-gray-600">
                            {submission.dateOfBaptism || '—'}
                          </div>
                        </td>
                        <td className="w-48 px-4 py-4 text-sm">
                          <div className="table-cell-wrap text-gray-600">
                            {getDepartmentLabel(submission.department)}
                          </div>
                        </td>
                        <td className="w-40 px-4 py-4 text-sm">
                          <div className="table-cell-wrap text-gray-600">
                            {submission.infoRequested.length > 0 ? submission.infoRequested.join(', ') : '—'}
                          </div>
                        </td>
                        <td className="w-32 px-4 py-4 text-sm">
                          {submission.prayerRequest ? (
                            <button
                              onClick={() => handlePrayerRequestClick(submission.prayerRequest, submission.name)}
                              className="inline-flex items-center px-2 py-1 bg-purple-100 text-purple-800 text-xs font-medium rounded-full hover:bg-purple-200 transition-colors duration-200"
                            >
                              <Eye className="w-3 h-3 mr-1" />
                              View
                            </button>
                          ) : (
                            <span className="text-gray-400">—</span>
                          )}
                        </td>
                        <td className="w-32 px-4 py-4 text-sm">
                          <div className="table-cell-wrap text-gray-600">
                            {submission.dateOfSubmission || '—'}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Mobile Cards */}
              <div className="lg:hidden">
                <div className="space-y-4 p-4">
                  {submissions.map((submission) => (
                    <div key={submission.id} className="mobile-table-card">
                      <div className="space-y-3">
                        <div className="flex justify-between items-start">
                          <div>
                            <h3 className="font-medium text-gray-900 text-responsive-base">{submission.name}</h3>
                            <p className="text-responsive-sm text-gray-600">{submission.phone || '—'}</p>
                            <p className="text-responsive-sm text-gray-600">{submission.email || '—'}</p>
                          </div>
                          <span className={`inline-flex px-2 py-1 text-xs font-semibold rounded-full ${
                            submission.attendeesStatus === '1st Time Guest' 
                              ? 'bg-blue-100 text-blue-800' 
                              : 'bg-green-100 text-green-800'
                          }`}>
                            {submission.attendeesStatus}
                          </span>
                        </div>
                        
                        <div className="grid grid-cols-1 gap-2 text-responsive-sm">
                          <div>
                            <span className="font-medium text-gray-700">Address:</span>
                            <span className="text-gray-600 ml-2">{submission.address || '—'}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Birthdate:</span>
                            <span className="text-gray-600 ml-2">{submission.birthdate || '—'}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Date of Baptism:</span>
                            <span className="text-gray-600 ml-2">{submission.dateOfBaptism || '—'}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Department:</span>
                            <span className="text-gray-600 ml-2">{getDepartmentLabel(submission.department)}</span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Info Requested:</span>
                            <span className="text-gray-600 ml-2">
                              {submission.infoRequested.length > 0 ? submission.infoRequested.join(', ') : '—'}
                            </span>
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Prayer Request:</span>
                            {submission.prayerRequest ? (
                              <button
                                onClick={() => handlePrayerRequestClick(submission.prayerRequest, submission.name)}
                                className="ml-2 inline-flex items-center px-2 py-1 bg-purple-100 text-purple-800 text-xs font-medium rounded-full hover:bg-purple-200 transition-colors duration-200"
                              >
                                <Eye className="w-3 h-3 mr-1" />
                                View
                              </button>
                            ) : (
                              <span className="text-gray-600 ml-2">—</span>
                            )}
                          </div>
                          <div>
                            <span className="font-medium text-gray-700">Date of Submission:</span>
                            <span className="text-gray-600 ml-2">{submission.dateOfSubmission || '—'}</span>
                          </div>
                        </div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="px-4 py-3 border-t border-gray-200 flex items-center justify-between">
                  <div className="flex items-center text-sm text-gray-700">
                    <span>
                      Showing page {currentPage} of {totalPages} ({totalSubmissions} total)
                    </span>
                  </div>
                  <div className="flex items-center space-x-2">
                    <button
                      onClick={() => setCurrentPage(prev => Math.max(prev - 1, 1))}
                      disabled={currentPage === 1}
                      className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Previous
                    </button>
                    <span className="px-3 py-1 text-sm text-gray-700">
                      {currentPage}
                    </span>
                    <button
                      onClick={() => setCurrentPage(prev => Math.min(prev + 1, totalPages))}
                      disabled={currentPage === totalPages}
                      className="px-3 py-1 border border-gray-300 rounded text-sm hover:bg-gray-50 disabled:opacity-50 disabled:cursor-not-allowed"
                    >
                      Next
                    </button>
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
        onSuccess={() => {
          setShowAddModal(false);
          setSuccessType('add');
          setShowSuccessModal(true);
        }}
      />

      <EditFormModal
        isOpen={showEditModal}
        onClose={() => setShowEditModal(false)}
        onSuccess={() => {
          setShowEditModal(false);
          setSuccessType('edit');
          setShowSuccessModal(true);
        }}
        submissions={selectionSubmissions}
        editingSubmission={editingSubmission}
        setEditingSubmission={setEditingSubmission}
      />

      <DeleteModal
        isOpen={showDeleteModal}
        onClose={() => setShowDeleteModal(false)}
        onSuccess={(count) => {
          setShowDeleteModal(false);
          setSuccessType('delete');
          setSuccessCount(count);
          setShowSuccessModal(true);
        }}
        submissions={selectionSubmissions}
      />

      <AdminSuccessModal
        isOpen={showSuccessModal}
        onClose={handleSuccessModalClose}
        type={successType}
        count={successCount}
      />

      <PrayerRequestModal
        isOpen={showPrayerModal}
        onClose={() => setShowPrayerModal(false)}
        prayerRequest={selectedPrayerRequest}
        userName={selectedUserName}
      />
    </div>
  );
};

export default AdminDashboard;
