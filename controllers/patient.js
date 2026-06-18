const supabase = require('../config/supabase');

function mapUser(row) {
  if (!row) return null;
  return {
    _id: row.id, name: row.name, email: row.email, age: row.age,
    role: row.role, authProvider: row.auth_provider,
    profileImage: row.profile_image, profileImagePublicId: row.profile_image_public_id,
    specialization: row.specialization_id, experienceYears: row.experience_years,
    phone: row.phone, isActive: row.is_active,
    createdAt: row.created_at, updatedAt: row.updated_at
  };
}

function mapAppointment(row) {
  if (!row) return null;
  return {
    _id: row.id, patient: row.patient_id, doctor: row.doctor_id,
    specialization: row.specialization_id, age: row.age,
    date: row.date, time: row.time, status: row.status,
    prescription: row.prescription, notes: row.notes,
    cancelledBy: row.cancelled_by, cancellationReason: row.cancellation_reason,
    completedAt: row.completed_at, createdAt: row.created_at, updatedAt: row.updated_at
  };
}

async function populateAppointment(app) {
  if (!app) return null;

  const { data: pat } = await supabase
    .from('users').select('id, name, email, age, phone, profile_image')
    .eq('id', app.patient).maybeSingle();
  app.patient = pat ? { _id: pat.id, name: pat.name, email: pat.email, age: pat.age, phone: pat.phone, profileImage: pat.profile_image } : null;

  const { data: doc } = await supabase
    .from('users').select('id, name, email, phone, profile_image, experience_years')
    .eq('id', app.doctor).maybeSingle();
  app.doctor = doc ? { _id: doc.id, name: doc.name, email: doc.email, phone: doc.phone, profileImage: doc.profile_image, experienceYears: doc.experience_years } : null;

  const { data: spec } = await supabase
    .from('specializations').select('id, name')
    .eq('id', app.specialization).maybeSingle();
  app.specialization = spec ? { _id: spec.id, name: spec.name } : null;

  return app;
}

const getDoctors = async (req, res) => {
  try {
    const { specialization, search } = req.query;

    let query = supabase
      .from('users')
      .select('*')
      .eq('role', 'doctor')
      .eq('is_active', true);

    if (specialization) {
      query = query.eq('specialization_id', specialization);
    }

    if (search) {
      query = query.ilike('name', `%${search}%`);
    }

    const { data: doctors, error } = await query.order('name', { ascending: true });
    if (error) throw error;

    const result = await Promise.all((doctors || []).map(async (doc) => {
      const d = mapUser(doc);
      if (d.specialization) {
        const { data: spec } = await supabase
          .from('specializations').select('id, name')
          .eq('id', d.specialization).maybeSingle();
        if (spec) d.specialization = { _id: spec.id, name: spec.name };
      }
      delete d.role;
      return d;
    }));

    res.json(result);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const bookAppointment = async (req, res) => {
  try {
    console.log("📩 بيانات الحجز:", req.body);

    const { doctorId, specializationId, date, time, notes } = req.body;
    const patientId = req.user._id;

    if (!doctorId || !specializationId || !date || !time) {
      console.log("❌ بعض البيانات ناقصة:", { doctorId, specializationId, date, time });
      return res.status(400).json({ success: false, message: 'يجب إدخال كل البيانات المطلوبة' });
    }

    // التحقق من وجود المريض
    const { data: patient } = await supabase
      .from('users').select('id').eq('id', patientId).maybeSingle();
    if (!patient) {
      return res.status(404).json({ success: false, message: 'المريض غير موجود' });
    }
    console.log("✅ تحقق 1: المريض موجود");

    // التحقق من وجود الطبيب
    const { data: doctor } = await supabase
      .from('users').select('id').eq('id', doctorId).eq('role', 'doctor').eq('specialization_id', specializationId).maybeSingle();
    if (!doctor) {
      return res.status(404).json({ success: false, message: 'الطبيب غير موجود أو التخصص غير متطابق' });
    }
    console.log("✅ تحقق 2: الطبيب موجود");

    // تجهيز التاريخ
    const selectedDate = new Date(date);
    selectedDate.setHours(0, 0, 0, 0);
    console.log("✅ تحقق 3: التاريخ جاهز:", selectedDate);

    // التأكد أن التاريخ في المستقبل
    const appointmentDateTime = new Date(`${selectedDate.toDateString()} ${time}`);
    if (appointmentDateTime < new Date()) {
      return res.status(400).json({ success: false, message: 'لا يمكن حجز موعد في الماضي' });
    }

    const dateStr = date;

    // التحقق أن المريض ليس لديه موعد في نفس التوقيت
    const { data: existingPatientAppointment } = await supabase
      .from('appointments')
      .select('id')
      .eq('patient_id', patientId)
      .eq('date', dateStr)
      .eq('time', time)
      .eq('status', 'scheduled')
      .maybeSingle();
    console.log("🔎 تحقق 4: مواعيد المريض في نفس التوقيت:", existingPatientAppointment);
    if (existingPatientAppointment) {
      return res.status(400).json({ success: false, message: 'لديك موعد آخر في نفس التوقيت. يرجى اختيار وقت آخر' });
    }

    // التحقق من جدول الطبيب
    const { data: doctorSchedule } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', doctorId)
      .eq('date', dateStr)
      .maybeSingle();
    console.log("🔎 تحقق 5: جدول الطبيب:", doctorSchedule);

    if (!doctorSchedule || !doctorSchedule.is_working_day) {
      return res.status(400).json({ success: false, message: 'الطبيب غير متاح في هذا اليوم' });
    }

    // تحقق أن الوقت المطلوب موجود
    console.log("🔎 تحقق 6: المواعيد المتاحة:", doctorSchedule.available_times);
    const availableTimes = doctorSchedule.available_times || [];
    if (!availableTimes.includes(time)) {
      return res.status(400).json({ success: false, message: 'هذا الموعد غير متاح' });
    }

    // التحقق من عدم وجود حجز مسبق
    const { data: existingDoctorAppointment } = await supabase
      .from('appointments')
      .select('id')
      .eq('doctor_id', doctorId)
      .eq('date', dateStr)
      .eq('time', time)
      .eq('status', 'scheduled')
      .maybeSingle();
    console.log("🔎 تحقق 7: حجز الطبيب في نفس الوقت:", existingDoctorAppointment);
    if (existingDoctorAppointment) {
      return res.status(400).json({ success: false, message: 'هذا الموعد محجوز بالفعل. يرجى اختيار وقت آخر' });
    }

    // إنشاء الموعد
    const { data: appointment, error } = await supabase
      .from('appointments')
      .insert({
        patient_id: patientId,
        doctor_id: doctorId,
        specialization_id: specializationId,
        date: dateStr,
        time,
        notes: notes || null
      })
      .select()
      .single();

    if (error) {
      if (error.code === '23505') {
        return res.status(400).json({ success: false, message: 'هذا الموعد محجوز بالفعل' });
      }
      throw error;
    }

    console.log("✅ تم إنشاء الموعد:", appointment);

    const newApp = mapAppointment(appointment);
    await populateAppointment(newApp);

    console.log("الموعد الجديد:", newApp);

    res.status(201).json({
      success: true,
      message: 'تم حجز الموعد بنجاح',
      data: newApp
    });
  } catch (error) {
    console.error('❌ خطأ في الحجز:', error);
    res.status(400).json({ success: false, message: error.message });
  }
};

const getPatientAppointments = async (req, res) => {
  try {
    const { status } = req.query;

    let query = supabase
      .from('appointments')
      .select('*')
      .eq('patient_id', req.user._id);

    if (status) {
      query = query.eq('status', status);
    }

    const { data: appointments, error } = await query
      .order('date', { ascending: false })
      .order('time', { ascending: false });

    if (error) throw error;

    const data = await Promise.all((appointments || []).map(a => populateAppointment(mapAppointment(a))));

    res.json({ success: true, data });
  } catch (error) {
    res.status(400).json({ success: false, message: error.message });
  }
};

const cancelAppointment = async (req, res) => {
  try {
    const { id } = req.params;
    const { cancellationReason } = req.body;

    const { data: appointment, error: fetchError } = await supabase
      .from('appointments')
      .select('*')
      .eq('id', id)
      .eq('patient_id', req.user._id)
      .maybeSingle();

    if (fetchError) throw fetchError;
    if (!appointment) {
      return res.status(404).json({ message: 'الموعد غير موجود' });
    }

    if (appointment.status === 'cancelled') {
      return res.status(400).json({ message: 'هذا الموعد ملغي بالفعل' });
    }

    const appointmentDateTime = new Date(`${new Date(appointment.date).toDateString()} ${appointment.time}`);
    if (appointmentDateTime < new Date()) {
      return res.status(400).json({ message: 'لا يمكن إلغاء موعد مضى وقته' });
    }

    const { data, error } = await supabase
      .from('appointments')
      .update({
        status: 'cancelled',
        cancelled_by: req.user._id,
        cancellation_reason: cancellationReason
      })
      .eq('id', id)
      .select()
      .single();

    if (error) throw error;

    const app = mapAppointment(data);

    res.json({ message: 'تم إلغاء الموعد بنجاح', appointment: app });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getPatientStats = async (req, res) => {
  try {
    const patientId = req.user._id;

    const { count: totalAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('patient_id', patientId);

    const { count: scheduledAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('patient_id', patientId).eq('status', 'scheduled');

    const { count: completedAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('patient_id', patientId).eq('status', 'completed');

    const { count: cancelledAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('patient_id', patientId).eq('status', 'cancelled');

    const today = new Date().toISOString().split('T')[0];

    const { count: upcomingAppointments } = await supabase
      .from('appointments').select('id', { count: 'exact', head: true })
      .eq('patient_id', patientId)
      .gte('date', today)
      .eq('status', 'scheduled');

    res.json({
      totalAppointments: totalAppointments || 0,
      scheduledAppointments: scheduledAppointments || 0,
      completedAppointments: completedAppointments || 0,
      cancelledAppointments: cancelledAppointments || 0,
      upcomingAppointments: upcomingAppointments || 0
    });
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getDoctorDetails = async (req, res) => {
  try {
    const { doctorId } = req.params;

    const { data: doctor, error } = await supabase
      .from('users')
      .select('*')
      .eq('id', doctorId)
      .eq('role', 'doctor')
      .eq('is_active', true)
      .maybeSingle();

    if (error) throw error;
    if (!doctor) {
      return res.status(404).json({ message: 'الطبيب غير موجود' });
    }

    const doc = mapUser(doctor);

    if (doc.specialization) {
      const { data: spec } = await supabase
        .from('specializations').select('id, name, description')
        .eq('id', doc.specialization).maybeSingle();
      if (spec) doc.specialization = { _id: spec.id, name: spec.name, description: spec.description };
    }

    res.json(doc);
  } catch (error) {
    res.status(400).json({ message: error.message });
  }
};

const getAvailableSlots = async (req, res) => {
  try {
    const { doctorId } = req.params;
    const { date } = req.query;

    if (!date) {
      return res.status(400).json({ success: false, message: 'التاريخ مطلوب' });
    }

    // جلب جدول الطبيب لليوم المطلوب
    const { data: schedule } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', doctorId)
      .eq('date', date)
      .maybeSingle();

    if (!schedule || !schedule.is_working_day) {
      return res.json([]);
    }

    // جلب المواعيد المحجوزة لهذا اليوم
    const { data: appointments } = await supabase
      .from('appointments')
      .select('time')
      .eq('doctor_id', doctorId)
      .eq('date', date)
      .eq('status', 'scheduled');

    const bookedTimes = (appointments || []).map(a => a.time);
    const availableTimes = (schedule.available_times || []).filter(
      time => !bookedTimes.includes(time)
    );

    res.json(availableTimes);
  } catch (error) {
    console.error('❌ خطأ في جلب المواعيد المتاحة:', error);
    res.status(500).json({ success: false, message: 'حدث خطأ أثناء جلب المواعيد المتاحة' });
  }
};

module.exports = {
  getDoctors, bookAppointment, getPatientAppointments,
  cancelAppointment, getPatientStats, getDoctorDetails, getAvailableSlots
};
