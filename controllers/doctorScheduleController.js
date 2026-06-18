const supabase = require('../config/supabase');

exports.saveSchedule = async (req, res) => {
  try {
    console.log('=== 🟢 بدء حفظ الجدول ===');
    console.log('🧩 raw body:', req.body);

    const doctorId = req.user._id;
    const { date, isWorkingDay } = req.body;
    let { availableTimes } = req.body;

    if (!date) {
      return res.status(400).json({ success: false, message: 'التاريخ مطلوب' });
    }

    let timesArray = [];
    if (Array.isArray(availableTimes)) {
      timesArray = availableTimes.filter(Boolean);
    } else if (typeof availableTimes === 'string') {
      try {
        const parsed = JSON.parse(availableTimes);
        timesArray = Array.isArray(parsed) ? parsed.filter(Boolean) : [availableTimes];
      } catch {
        timesArray = availableTimes.split(',').map(t => t.trim()).filter(Boolean);
      }
    }

    console.log('📊 سيتم حفظ', timesArray.length, 'موعد:', timesArray);

    // تحديث أو إدراج الجدول
    const { data: existing } = await supabase
      .from('doctor_schedules')
      .select('id')
      .eq('doctor_id', doctorId)
      .eq('date', date)
      .maybeSingle();

    let savedSchedule;
    if (existing) {
      const { data, error } = await supabase
        .from('doctor_schedules')
        .update({
          available_times: timesArray,
          is_working_day: Boolean(isWorkingDay)
        })
        .eq('id', existing.id)
        .select()
        .single();
      if (error) throw error;
      savedSchedule = data;
    } else {
      const { data, error } = await supabase
        .from('doctor_schedules')
        .insert({
          doctor_id: doctorId,
          date,
          available_times: timesArray,
          is_working_day: Boolean(isWorkingDay)
        })
        .select()
        .single();
      if (error) throw error;
      savedSchedule = data;
    }

    console.log('💾 النتيجة بعد الحفظ:', savedSchedule);

    res.json({
      success: true,
      message: isWorkingDay
        ? `تم حفظ ${(savedSchedule.available_times || []).length} موعد متاح`
        : 'تم تعيين اليوم كإجازة',
      data: {
        _id: savedSchedule.id,
        doctor: savedSchedule.doctor_id,
        date: savedSchedule.date,
        availableTimes: savedSchedule.available_times,
        isWorkingDay: savedSchedule.is_working_day,
        createdAt: savedSchedule.created_at,
        updatedAt: savedSchedule.updated_at
      }
    });
  } catch (error) {
    console.error('❌ خطأ في حفظ الجدول:', error);
    res.status(500).json({
      success: false,
      message: 'حدث خطأ في الخادم أثناء حفظ الجدول',
      error: error.message
    });
  }
};

exports.getSchedule = async (req, res) => {
  try {
    const { date } = req.query;
    const doctorId = req.user._id;

    if (!date) {
      return res.status(400).json({ success: false, message: 'التاريخ مطلوب' });
    }

    const { data: schedule, error } = await supabase
      .from('doctor_schedules')
      .select('*')
      .eq('doctor_id', doctorId)
      .eq('date', date)
      .maybeSingle();

    if (error) throw error;

    res.json({
      success: true,
      data: schedule ? {
        _id: schedule.id,
        doctor: schedule.doctor_id,
        date: schedule.date,
        availableTimes: schedule.available_times,
        isWorkingDay: schedule.is_working_day,
        createdAt: schedule.created_at,
        updatedAt: schedule.updated_at
      } : {
        date,
        availableTimes: [],
        isWorkingDay: true
      }
    });
  } catch (error) {
    console.error('❌ خطأ في جلب الجدول:', error);
    res.status(500).json({ success: false, message: 'حدث خطأ في الخادم أثناء جلب الجدول' });
  }
};
